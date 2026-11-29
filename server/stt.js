// Голосовые сообщения (DEMO): расшифровка речи через ElevenLabs Scribe. Ключ ELEVENLABS_API_KEY — только на сервере.
// Запись не сохраняется: звук сразу уходит на расшифровку, обратно возвращается только текст.
import { take } from './budget.js'

export class STTError extends Error { constructor(code, msg) { super(msg); this.code = code } }
const key = () => String(process.env.ELEVENLABS_API_KEY || '').trim()
export const sttReady = () => !!key()
export const MAX_BYTES = 280_000 // ≈ 45 секунд речи в opus 24 кбит/с
const LANG = { ru: 'rus', kk: 'kaz', en: 'eng' }
const TYPES = /^audio\/(webm|ogg|mp4|mpeg|wav|x-m4a|aac)(;.*)?$/

/** body: { audio: base64, mime, lang } → { text } */
export async function transcribe(body, { fetchImpl = fetch } = {}) {
  if (!sttReady()) throw new STTError(503, 'Голосовой ввод не подключён.')
  const mime = String(body?.mime || 'audio/webm')
  if (!TYPES.test(mime)) throw new STTError(400, 'Неподдерживаемый формат записи.')
  const buf = Buffer.from(String(body?.audio || ''), 'base64')
  if (buf.length < 800) throw new STTError(400, 'Запись слишком короткая.')
  if (buf.length > MAX_BYTES) throw new STTError(413, 'Запись слишком длинная: до 45 секунд.')

  if (!take('stt')) throw new STTError(429, 'Дневной лимит голосовых сообщений исчерпан.')

  const form = new FormData()
  form.append('model_id', String(process.env.ELEVENLABS_STT_MODEL || 'scribe_v2'))
  if (LANG[body?.lang]) form.append('language_code', LANG[body.lang])
  form.append('tag_audio_events', 'false')
  form.append('file', new Blob([buf], { type: mime.split(';')[0] }), `voice.${mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm'}`)

  let res, data
  try {
    res = await fetchImpl('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': key() }, body: form, signal: AbortSignal.timeout(30_000) })
    data = await res.json().catch(() => ({}))
  } catch (e) {
    console.error('ElevenLabs STT недоступен:', e.message)
    throw new STTError(502, 'Сервис распознавания речи не отвечает.')
  }
  if (!res.ok) {
    console.error(`ElevenLabs STT: ${res.status} ${JSON.stringify(data).slice(0, 300)}`)
    throw new STTError(res.status === 429 ? 429 : 502, res.status === 429 ? 'Лимит распознавания исчерпан.' : 'Сервис распознавания речи не отвечает.')
  }
  const text = String(data.text ?? '').replace(/\s+/g, ' ').trim()
  if (!text) throw new STTError(422, 'Не удалось разобрать речь. Попробуйте ещё раз.')
  return { text: text.slice(0, 1000) }
}
