import { api, getToken, isOnline, setToken, viaServer } from './api'
import { GUEST, dropState, loadState, newState, saveState } from './store'

// Два режима. С сервером (npm run server): аккаунты, прогресс и друзья на backend, токен в localStorage.
// Без сервера: ДЕМО-аккаунты в localStorage (пароль — SHA-256, это НЕ защита).
const USERS = 'gas-users', SESSION = 'gas-session', ME = 'gas-me'
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v))

async function hash(s) {
  if (!globalThis.crypto?.subtle) return btoa(unescape(encodeURIComponent(s)))
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
}

// Если сервер есть, а входа через него не было (старый демо-аккаунт) — просим войти заново
export const sessionId = () => (isOnline() && !getToken() ? null : read(SESSION, null))
export const hasLocalAccounts = () => read(USERS, []).length > 0
export const listUserIds = () => read(USERS, []).map((u) => u.id)
export const emailOf = (id) => read(ME, null)?.id === id ? read(ME).email : read(USERS, []).find((u) => u.id === id)?.email ?? ''
export const usernameOf = (id) => (read(ME, null)?.id === id ? read(ME).username : '')

function startSession(r) { // ответ сервера → локальная сессия
  setToken(r.token); write(ME, r.user); write(SESSION, r.user.id)
  return r.user.id
}

// Только новый аккаунт и только по явному выбору ученика. Не переносим
// профиль, подписку и настройки с общего устройства.
export function hasGuestProgress() {
  const guest = loadState(GUEST)
  return !!(guest.stats.answered || guest.records.games || guest.bookmarks?.length)
}
function registrationState(profile, carry) {
  const state = newState(profile)
  if (carry) {
    const guest = loadState(GUEST)
    for (const field of ['completed', 'activity', 'stats', 'srs', 'mistakes', 'seen', 'xp', 'lastDay', 'streak', 'bestStreak', 'records', 'hearts', 'acc', 'unlocked', 'bookmarks']) {
      state[field] = guest[field]
    }
  }
  return state
}

export async function register({ name, username, email, password, avatar, goal, theme, carry }) {
  const profile = { name: name.trim(), avatar, goal, theme }
  if (isOnline()) {
    const r = await api('/register', { method: 'POST', body: { email, username, password } })
    const id = startSession(r)
    // Был демо-аккаунт с этим email → переносим его прогресс на сервер
    const demo = read(USERS, []).find((u) => u.email === email.trim().toLowerCase())
    saveState(id, demo && !carry ? loadState(demo.id) : registrationState(profile, carry)) // первый PUT /api/state уйдёт сам
    return { id, recoveryCode: r.recoveryCode }
  }
  email = email.trim().toLowerCase()
  const users = read(USERS, [])
  if (users.some((u) => u.email === email)) throw new Error('Этот email уже зарегистрирован. Войдите в аккаунт.')
  const id = globalThis.crypto?.randomUUID?.() ?? String(Date.now())
  write(USERS, [...users, { id, email, pass: await hash(password) }])
  saveState(id, registrationState(profile, carry))
  write(SESSION, id)
  return { id }
}

export async function login(key, password) {
  if (isOnline()) return startSession(await api('/login', { method: 'POST', body: { login: key, password } }))
  const u = read(USERS, []).find((x) => x.email === key.trim().toLowerCase())
  if (!u || u.pass !== (await hash(password))) throw new Error('Неверный email или пароль.')
  write(SESSION, u.id)
  return u.id
}

// Восстановление доступа по коду, выданному при регистрации. Возвращает { id, recoveryCode } — новый код взамен сгоревшего.
export async function recover(login, code, password) {
  const r = await api('/recover', { method: 'POST', body: { login, code, password } })
  return { id: startSession(r), recoveryCode: r.recoveryCode }
}
// Аккаунт без пароля (создан через Google) подтверждает действие свежим входом через Google: вместо пароля передаётся credential
export const changePassword = (current, next, credential) => api('/password', { method: 'POST', body: { current, next, credential } }) // для первого пароля вернёт и recoveryCode
export const newRecoveryCode = (password, credential) => api('/recovery-code', { method: 'POST', body: { password, credential } }).then((r) => r.recoveryCode)
export const accountAuthInfo = () => api('/account/auth') // { hasPassword, google, googleEnabled }

// ── Вход и регистрация через Google ──
export async function googleSignIn(credential) {
  const r = await api('/auth/google', { method: 'POST', body: { credential } })
  return r.status === 'ok' ? { status: 'ok', id: startSession(r) } : r // new { ticket, email, name, username } | link { ticket, email }
}
export async function googleRegister({ ticket, username, name, avatar, goal, theme, carry }) {
  const id = startSession(await api('/auth/google/register', { method: 'POST', body: { ticket, username } }))
  saveState(id, registrationState({ name: name.trim(), avatar, goal, theme }, carry))
  return { id }
}
export const googleLink = async (ticket, password) => startSession(await api('/auth/google/link', { method: 'POST', body: { ticket, password } }))
export const listSessions = () => api('/sessions').then((r) => r.sessions)
export const revokeOthers = () => api('/sessions/revoke-others', { method: 'POST' })
// ── Управление аккаунтом. Подтверждение: password (или credential — свежий вход Google для аккаунта без пароля) ──
const updateMe = (u) => { write(ME, { ...read(ME, {}), ...u }); return u }
export const changeUsername = (username, password, credential) => api('/account/username', { method: 'POST', body: { username, password, credential } }).then((r) => updateMe(r.user))
export const changeEmail = (email, password, credential) => api('/account/email', { method: 'POST', body: { email, password, credential } }).then((r) => updateMe(r.user))
export const linkGoogle = (credential, password) => api('/account/google/link', { method: 'POST', body: { credential, password } })
export const unlinkGoogle = (password) => api('/account/google/unlink', { method: 'POST', body: { password } })
export const revokeSession = (id) => api('/sessions/revoke', { method: 'POST', body: { id } })
export async function logoutAll() { // завершает все сессии, включая эту
  await api('/logout-all', { method: 'POST' })
  setToken(null); localStorage.removeItem(SESSION); localStorage.removeItem(ME)
}
export const checkUsername = (u) => api(`/username-available?u=${encodeURIComponent(u)}`)
export async function exportData() { // скачать свои данные файлом
  const data = await api('/export')
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })), download: 'gas-data.json' })
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export function logout() {
  if (viaServer()) api('/logout', { method: 'POST' }).catch(() => {})
  setToken(null); localStorage.removeItem(SESSION); localStorage.removeItem(ME)
}
export async function deleteAccount(id, password, credential) {
  if (viaServer()) await api('/me', { method: 'DELETE', body: { password, credential } }) // ошибка (неверный пароль) пробрасывается наверх
  write(USERS, read(USERS, []).filter((u) => u.id !== id))
  dropState(id); logout()
}
