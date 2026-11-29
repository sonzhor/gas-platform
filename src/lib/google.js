// Кнопка «Войти через Google» (Google Identity Services). Client ID приходит с сервера (/api/auth/config), в сборку он не вшит:
// нет GOOGLE_CLIENT_ID на сервере — кнопки нет, остальной вход работает как раньше.
import { api, isOnline } from './api'

let cfg
/** Client ID из настроек сервера или null (Google не настроен / сервера нет). Результат запоминается. */
export const googleClientId = () => {
  if (!isOnline()) return Promise.resolve(null)
  return (cfg ??= api('/auth/config').then((r) => r.google || null).catch(() => { cfg = undefined; return null }))
}

let loading
const loadGsi = () => {
  if (window.google?.accounts?.id) return Promise.resolve(window.google)
  return (loading ??= new Promise((ok, no) => {
    const s = Object.assign(document.createElement('script'), { src: 'https://accounts.google.com/gsi/client', async: true, defer: true })
    s.onload = () => (window.google?.accounts?.id ? ok(window.google) : no(new Error('gsi')))
    s.onerror = () => { loading = undefined; s.remove(); no(new Error('gsi')) }
    document.head.appendChild(s)
  }))
}

// GIS инициализируется один раз на Client ID, а кто сейчас ждёт ответ — запоминаем в handler
let handler = null, inited = ''
const isDark = () => {
  const t = document.documentElement.getAttribute('data-theme')
  return t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
}

/** Рисует официальную кнопку Google в el. onCredential(idToken) вызывается после входа. */
export async function mountGoogleButton(el, clientId, onCredential, lang = 'ru') {
  const g = await loadGsi()
  handler = onCredential
  if (inited !== clientId) {
    g.accounts.id.initialize({ client_id: clientId, callback: (r) => r?.credential && handler?.(r.credential), ux_mode: 'popup', auto_select: false, cancel_on_tap_outside: true })
    inited = clientId
  }
  el.replaceChildren()
  g.accounts.id.renderButton(el, {
    type: 'standard', theme: isDark() ? 'filled_black' : 'outline', size: 'large', text: 'continue_with', shape: 'pill', logo_alignment: 'left',
    width: Math.min(400, Math.max(220, Math.round(el.clientWidth || 320))), locale: lang,
  })
}
export const releaseGoogleButton = (onCredential) => { if (handler === onCredential) handler = null }
