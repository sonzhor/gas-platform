// Freedom Pay (ex-Paybox): подпись, создание платежа, статус, ответы на колбэки.
// Документация: https://docs.freedompay.kz (Merchant API → Overview → Signature, Callbacks)
import crypto from 'node:crypto'

const salt = () => crypto.randomBytes(12).toString('hex')

// Значения вложенных параметров подставляются на место родителя, внутри — по алфавиту ключей.
const flat = (v) =>
  Array.isArray(v) ? v.flatMap(flat)
  : v !== null && typeof v === 'object' ? Object.keys(v).sort().flatMap((k) => flat(v[k]))
  : [String(v ?? '')]

/** pg_sig = md5( script ; значения параметров по алфавиту имён ; секретный ключ ). pg_sig в расчёте не участвует. */
export function sign(script, params, secret) {
  const rest = { ...params }
  delete rest.pg_sig
  const vals = Object.keys(rest).sort().flatMap((k) => flat(rest[k]))
  return crypto.createHash('md5').update([script, ...vals, secret].join(';')).digest('hex')
}

export function verify(script, params, secret) {
  const got = String(params?.pg_sig ?? '').toLowerCase()
  if (!/^[0-9a-f]{32}$/.test(got)) return false
  return crypto.timingSafeEqual(Buffer.from(sign(script, params, secret)), Buffer.from(got))
}

const unesc = (s) => s.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&')
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Плоский разбор <response>…</response>. Вложенные списки подпись не пройдут — для нас это безопасный отказ. */
export function parseXml(text) {
  const out = {}
  for (const m of String(text).matchAll(/<(pg_[a-z0-9_]+)>([\s\S]*?)<\/\1>/g)) out[m[1]] = unesc(m[2].trim())
  return out
}

/** Ответ на колбэк (result/check): XML, подписан тем же ключом. script — последний сегмент URL колбэка. */
export function reply(script, secret, status, description) {
  const f = { pg_status: status, ...(description ? { pg_description: description } : {}), pg_salt: salt() }
  f.pg_sig = sign(script, f, secret)
  return `<?xml version="1.0" encoding="utf-8"?>\n<response>${Object.entries(f).map(([k, v]) => `<${k}>${esc(v)}</${k}>`).join('')}</response>`
}

export function config(env = process.env) {
  const merchantId = env.FREEDOMPAY_MERCHANT_ID, secret = env.FREEDOMPAY_SECRET_KEY
  if (!merchantId || !secret) return null
  return {
    merchantId: String(merchantId), secret,
    api: (env.FREEDOMPAY_API || 'https://api.freedompay.kz').replace(/\/+$/, ''),
    test: env.FREEDOMPAY_TEST === '1',
    publicUrl: (env.PUBLIC_URL || '').replace(/\/+$/, ''),
  }
}

export class ProviderError extends Error {
  constructor(code, msg) { super(msg || `Freedom Pay error ${code}`); this.code = code }
}

async function call(cfg, script, params, fetchImpl) {
  const body = { pg_merchant_id: cfg.merchantId, ...params, pg_salt: salt() }
  body.pg_sig = sign(script, body, cfg.secret)
  const res = await fetchImpl(`${cfg.api}/${script}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(15_000),
  })
  const d = parseXml(await res.text())
  if (d.pg_status === 'error') throw new ProviderError(d.pg_error_code, d.pg_error_description) // ошибки приходят без подписи
  if (d.pg_status !== 'ok' || !verify(script, d, cfg.secret)) throw new ProviderError('sig', 'Ответ Freedom Pay не прошёл проверку подписи')
  return d
}

/** Создаёт платёж, возвращает ссылку на платёжную страницу. Карту клиент вводит у Freedom Pay, не у нас. */
export async function initPayment(cfg, order, fetchImpl = fetch) {
  const params = {
    pg_order_id: order.id,
    pg_amount: String(order.amount),
    pg_currency: order.currency,
    pg_description: order.description,
    pg_lifetime: '3600',
    pg_language: 'ru',
    pg_request_method: 'POST',
    pg_result_url: `${cfg.publicUrl}/api/billing/freedompay/result`,
    pg_check_url: `${cfg.publicUrl}/api/billing/freedompay/check`,
    pg_success_url: `${cfg.publicUrl}/?pay=success`,
    pg_failure_url: `${cfg.publicUrl}/?pay=fail`,
    ...(cfg.test ? { pg_testing_mode: '1' } : {}),
  }
  const d = await call(cfg, 'init_payment.php', params, fetchImpl)
  if (!/^https:\/\//.test(d.pg_redirect_url ?? '')) throw new ProviderError('url', 'Нет ссылки на оплату')
  return { paymentId: d.pg_payment_id, url: d.pg_redirect_url }
}

/** Статус по номеру заказа — на случай, если колбэк не дошёл. */
export const getStatus = (cfg, orderId, fetchImpl = fetch) => call(cfg, 'get_status3.php', { pg_order_id: orderId }, fetchImpl)
