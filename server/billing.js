// Подписка Pro: заказы, права на Pro (только на сервере), Freedom Pay.
//   FREEDOMPAY_MERCHANT_ID, FREEDOMPAY_SECRET_KEY, PUBLIC_URL (https://ваш-домен) — боевой режим
//   FREEDOMPAY_TEST=1 — тестовые платежи; PRO_DEMO=1 — выдача Pro без оплаты (только для разработки).
//   В `npm run dev` (NODE_ENV=development) демо включено само, чтобы можно было проверять Pro; PRO_DEMO=0 — выключить.
//   На боевом сайте (NODE_ENV=production, как в Dockerfile) демо само не включается никогда.
import crypto from 'node:crypto'
import * as FP from './freedompay.js'

const DAY = 864e5
export const PLANS = { month: { days: 30, title: 'месяц' }, year: { days: 365, title: 'год' } }

/** Новый срок Pro: продлеваем от конца текущего, если он ещё не истёк. */
export const extend = (until, plan, now = Date.now()) => Math.max(now, until || 0) + PLANS[plan].days * DAY
export const proOf = (ent, now = Date.now()) => (ent && ent.until > now ? { pro: true, plan: ent.plan ?? null, until: ent.until } : { pro: false, plan: null, until: 0 })

const ASK_MS = Number(process.env.BILLING_RECONCILE_MS ?? 15_000) // как часто спрашивать статус у Freedom Pay, если колбэк не пришёл
const XML = { 'Content-Type': 'application/xml; charset=utf-8' }

export function mountBilling({ on, fail, store, limiter, prices, onChange = () => {}, env = process.env, fetchImpl = fetch }) {
  const cfg = FP.config(env)
  const live = !!(cfg && cfg.publicUrl.startsWith('https://')) // колбэки Freedom Pay идут только на https
  const demo = !live && (env.PRO_DEMO === '1' || (env.PRO_DEMO !== '0' && env.NODE_ENV === 'development'))
  const mode = live ? 'live' : demo ? 'demo' : 'off'
  if (cfg && !live) console.warn('! Freedom Pay: задан ключ, но PUBLIC_URL должен быть https://… — оплата выключена')
  console.log(`GAS: оплата Pro — ${mode}${live && cfg.test ? ' (тестовый режим)' : ''}`)

  const grant = (uid, plan) => store.pro.set(uid, extend(store.pro.get(uid)?.until, plan), plan)
  /** Помечает заказ оплаченным и продлевает Pro — один раз, атомарно. */
  const settle = (order, extId) => store.tx(() => {
    if (!store.order.markPaid(order.id, extId, Date.now())) return false
    grant(order.uid, order.plan)
    return true
  })
  const paidOk = (order, d) => String(d.pg_currency) === order.currency && Number(d.pg_amount) === order.amount

  on('GET', '/api/billing/config', () => [200, { mode }], true)

  on('POST', '/api/billing/checkout', async ({ auth, body }) => {
    const plan = body.plan === 'month' || body.plan === 'year' ? body.plan : null
    if (!plan) fail(400, 'Неизвестный тариф.')
    const uid = auth.user.id
    if (limiter.hit(`pay:${uid}`, 8, 600_000)) fail(429, 'Слишком много попыток. Подождите несколько минут.')
    if (mode === 'demo') {
      grant(uid, plan); onChange(uid)
      return [200, { demo: true, ...proOf(store.pro.get(uid)) }]
    }
    if (mode !== 'live') fail(503, 'Оплата ещё не подключена.')
    const amount = Math.round(Number(prices()[plan]?.rub)) // историческое имя поля: сумма в тенге
    if (!(amount >= 100)) fail(500, 'Цена не настроена.')
    const order = { id: `gas${crypto.randomBytes(9).toString('hex')}`, uid, provider: 'freedompay', plan, amount, currency: 'KZT', status: 'pending', createdAt: Date.now() }
    store.order.create(order)
    try {
      const r = await FP.initPayment(cfg, { ...order, description: `GAS Pro — ${PLANS[plan].title}` }, fetchImpl)
      return [200, { url: r.url, orderId: order.id }]
    } catch (e) {
      store.order.setStatus(order.id, 'failed')
      console.error('Freedom Pay init:', e.code, e.message)
      fail(502, 'Платёжный сервис недоступен. Попробуйте позже.')
    }
  })

  // Колбэк не дошёл? Раз в ASK_MS спрашиваем статус у Freedom Pay (только для ожидающего заказа).
  const lastAsk = new Map()
  async function reconcile(order) {
    if (Date.now() - (lastAsk.get(order.id) ?? 0) < ASK_MS) return
    lastAsk.set(order.id, Date.now())
    try {
      const d = await FP.getStatus(cfg, order.id, fetchImpl)
      if (!paidOk(order, d)) return
      if (d.pg_payment_status === 'success') { if (settle(order, String(d.pg_payment_id))) onChange(order.uid) }
      else if (d.pg_payment_status === 'error') store.order.setStatus(order.id, 'failed')
    } catch (e) { console.error('Freedom Pay status:', e.code, e.message) }
  }

  on('GET', '/api/billing/status', async ({ auth }) => {
    const uid = auth.user.id
    let order = store.order.latest(uid)
    if (live && order?.status === 'pending' && Date.now() - order.createdAt >= ASK_MS) {
      await reconcile(order)
      order = store.order.latest(uid)
    }
    return [200, { ...proOf(store.pro.get(uid)), order: order && { id: order.id, status: order.status, plan: order.plan } }]
  })

  // ── колбэки Freedom Pay (без авторизации; доверяем только подписи) ──
  const need = () => { if (!live) fail(404, 'Не найдено.'); return cfg }

  on('POST', '/api/billing/freedompay/result', ({ body }) => {
    const c = need()
    if (!FP.verify('result', body, c.secret)) fail(400, 'Bad signature')
    const answer = (s, d) => [200, FP.reply('result', c.secret, s, d), XML]
    const order = store.order.get(String(body.pg_order_id ?? ''))
    if (!order || order.provider !== 'freedompay') {
      console.error('Freedom Pay: платёж по неизвестному заказу', body.pg_order_id, body.pg_payment_id) // не возвращаем деньги автоматически: возможна общая касса
      return answer('ok')
    }
    if (!paidOk(order, body)) return answer('rejected', 'Сумма не совпадает')
    if (String(body.pg_result) === '1') {
      if (settle(order, String(body.pg_payment_id))) onChange(order.uid)
    } else if (order.status === 'pending') store.order.setStatus(order.id, 'failed')
    return answer('ok')
  }, true)

  on('POST', '/api/billing/freedompay/check', ({ body }) => {
    const c = need()
    if (!FP.verify('check', body, c.secret)) fail(400, 'Bad signature')
    const order = store.order.get(String(body.pg_order_id ?? ''))
    const ok = order && order.status === 'pending' && paidOk(order, body)
    return [200, FP.reply('check', c.secret, ok ? 'ok' : 'rejected', ok ? '' : 'Заказ недоступен для оплаты'), XML]
  }, true)

  return { mode }
}
