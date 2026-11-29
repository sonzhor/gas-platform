// Вход через Google (Sign in with Google / Google Identity Services). Зависимостей нет — только node:crypto.
// Клиент получает от Google подписанный ID-токен (JWT, RS256) и присылает его сюда. Мы НЕ доверяем ему на слово:
// проверяем подпись публичным ключом Google (JWKS), издателя (iss), получателя (aud = наш Client ID), срок (exp)
// и подтверждённый email. Только после этого пускаем в аккаунт.
import crypto from 'node:crypto'

const ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com'])
const jwksUrl = () => process.env.GOOGLE_JWKS_URL || 'https://www.googleapis.com/oauth2/v3/certs' // переопределяется только в тестах

export class GoogleError extends Error {
  constructor(code, msg) { super(msg ?? code); this.code = code } // code: 'bad' — токен не подошёл, 'net' — не достучались до Google, 'off' — не настроено
}
const bad = (why) => new GoogleError('bad', `Google token rejected: ${why}`)

// ── ключи Google: кэшируем по Cache-Control, при неизвестном kid (ротация ключей) перечитываем не чаще раза в минуту ──
let cache = { keys: new Map(), exp: 0, at: 0 }
async function loadKeys(fetchImpl, force) {
  const now = Date.now()
  if (!force && cache.exp > now && cache.keys.size) return cache.keys
  if (force && now - cache.at < 60_000 && cache.keys.size) return cache.keys // защита: мусорные токены не должны гонять нас к Google каждый раз
  let r
  try { r = await fetchImpl(jwksUrl(), { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(5000) }) } catch { throw new GoogleError('net', 'Google keys unavailable') }
  if (!r.ok) throw new GoogleError('net', `Google keys: HTTP ${r.status}`)
  const maxAge = Number(/max-age=(\d+)/.exec(r.headers.get('cache-control') ?? '')?.[1]) || 3600
  let body
  try { body = await r.json() } catch { throw new GoogleError('net', 'Google keys: bad JSON') }
  cache = { keys: new Map((body.keys ?? []).filter((k) => k.kid && k.kty === 'RSA').map((k) => [k.kid, k])), exp: now + Math.min(Math.max(maxAge, 60), 86_400) * 1000, at: now }
  return cache.keys
}
export const resetKeyCache = () => { cache = { keys: new Map(), exp: 0, at: 0 } } // для тестов

const b64 = (s) => Buffer.from(s, 'base64url')

/** Проверяет ID-токен Google. Возвращает { sub, email, name, iat }. Любая проблема — GoogleError. */
export async function verifyIdToken(token, clientId, { now = Date.now(), fetchImpl = fetch } = {}) {
  if (!clientId) throw new GoogleError('off', 'Google sign-in is not configured')
  const s = String(token ?? '')
  const parts = s.split('.')
  if (parts.length !== 3 || s.length > 4096) throw bad('format')
  let head, claims
  try { head = JSON.parse(b64(parts[0]).toString()); claims = JSON.parse(b64(parts[1]).toString()) } catch { throw bad('json') }
  if (head?.alg !== 'RS256' || typeof head.kid !== 'string') throw bad('alg') // «alg: none» и HS256 отсекаются здесь
  let jwk = (await loadKeys(fetchImpl, false)).get(head.kid)
  if (!jwk) jwk = (await loadKeys(fetchImpl, true)).get(head.kid)
  if (!jwk) throw bad('kid')
  let valid = false
  try { valid = crypto.verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), crypto.createPublicKey({ key: jwk, format: 'jwk' }), b64(parts[2])) } catch { /* невалидная подпись */ }
  if (!valid) throw bad('signature')

  const t = now / 1000, skew = 60
  if (!ISSUERS.has(claims.iss)) throw bad('iss')
  if (!(Array.isArray(claims.aud) ? claims.aud.includes(clientId) : claims.aud === clientId)) throw bad('aud') // токен выдан не для нашего приложения
  if (typeof claims.exp !== 'number' || claims.exp < t - skew) throw bad('expired')
  if (typeof claims.iat !== 'number' || claims.iat > t + 300) throw bad('iat')
  if (typeof claims.sub !== 'string' || !claims.sub) throw bad('sub')
  if (typeof claims.email !== 'string' || !(claims.email_verified === true || claims.email_verified === 'true')) throw bad('email') // непроверенный email не годится
  return { sub: claims.sub, email: claims.email.trim().toLowerCase(), name: String(claims.name ?? '').slice(0, 60), iat: claims.iat }
}

// ── «билет»: после проверки токена Google клиент должен ещё выбрать логин (или ввести пароль для привязки).
// Состояние хранить негде и не нужно: подписываем HMAC-ом короткоживущую запись. Подделать или изменить её нельзя. ──
export function signTicket(data, secret, ttlMs = 10 * 60_000) {
  const body = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + ttlMs })).toString('base64url')
  return `${body}.${crypto.createHmac('sha256', secret).update(body).digest('base64url')}`
}
export function readTicket(ticket, secret) {
  const [body, sig] = String(ticket ?? '').split('.')
  if (!body || !sig) return null
  const want = crypto.createHmac('sha256', secret).update(body).digest()
  let got
  try { got = Buffer.from(sig, 'base64url') } catch { return null }
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return null
  try { const d = JSON.parse(Buffer.from(body, 'base64url').toString()); return d.exp > Date.now() ? d : null } catch { return null }
}

/** Предлагаем свободный логин по email/имени: латиница, цифры, «_», 3–20 символов. */
export function suggestUsername(email, name, taken) {
  const clean = (s) => String(s).toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').replace(/_{2,}/g, '_')
  let base = clean(String(email).split('@')[0]) || clean(name) || 'player'
  if (base.length < 3) base = (base + '_geo').slice(0, 20)
  base = base.slice(0, 16)
  if (!taken(base)) return base
  for (let i = 2; i < 1000; i++) { const c = `${base.slice(0, 20 - String(i).length)}${i}`; if (!taken(c)) return c }
  return `${base.slice(0, 10)}${crypto.randomInt(1000, 9999)}`
}
