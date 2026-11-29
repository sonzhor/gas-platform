// Общий дневной лимит на платные сервисы. Лимиты на одного пользователя не спасают, когда сайт открыт всем:
// аккаунтов можно создать сколько угодно, а ключи и деньги на них — ваши.
// Счётчики переживают перезапуск (DATA_DIR/usage.json). Сутки считаются по UTC.
import fs from 'node:fs'
import path from 'node:path'

const DEFAULTS = {
  ai: ['AI_DAILY_MAX', 1500],       // запросов к DeepSeek в сутки (чат, подсказки, «Объясни Гасу», план)
  tts: ['TTS_DAILY_CHARS', 5000],   // символов озвучки в сутки (повторы из кэша не считаются)
  stt: ['STT_DAILY_MAX', 100],      // голосовых сообщений в сутки
}
let file = null, state = { day: '', used: {} }
const today = () => new Date().toISOString().slice(0, 10)

export function initBudget(dir) {
  file = path.join(dir, 'usage.json')
  try { state = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { state = { day: '', used: {} } }
}
export function limitOf(kind) {
  const [name, def] = DEFAULTS[kind]
  const raw = String(process.env[name] ?? '').trim()
  const n = Number(raw)
  return raw && Number.isFinite(n) && n >= 0 ? n : def
}
/** Списывает amount из дневного лимита. false — лимит исчерпан, платный запрос делать нельзя. */
export function take(kind, amount = 1) {
  if (state.day !== today()) state = { day: today(), used: {} }
  const next = (state.used[kind] ?? 0) + amount
  if (next > limitOf(kind)) return false
  state.used[kind] = next
  if (file) {
    try { fs.writeFileSync(file, JSON.stringify(state)) } catch (e) { console.error('Счётчик лимитов не записан:', e.message) }
  }
  return true
}
