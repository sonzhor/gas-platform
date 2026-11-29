// Клиент «Объясни Гасу» и «Плана от Гаса». Запросы идут на наш сервер, ключ ИИ в браузер не попадает.
import { getToken } from './api'
import { getLang } from './i18n'
import { today } from './dates'

const BASE = import.meta.env.VITE_API_URL ?? ''
const post = async (path, body) => {
  const res = await fetch(`${BASE}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` }, body: JSON.stringify({ ...body, lang: getLang() }) })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Нет связи с Гасом. Проверьте интернет и попробуйте снова.')
  return data
}
export const askExplain = (topic, points, answer, prev) => post('/api/ai/explain', { topic, points, answer, prev })
export const askCoach = (steps) => post('/api/ai/coach', { steps })

// Итоги объяснений хранятся на устройстве: «План от Гаса» вернёт тему, если понимание было слабым
const KEY = 'gas-explained'
export const explained = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} } }
export function saveExplained(id, title, level) {
  const all = explained()
  all[id] = { title, level, date: today() }
  try { localStorage.setItem(KEY, JSON.stringify(all)) } catch { /* приватный режим */ }
}
