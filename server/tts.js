// Озвучка (DEMO): ElevenLabs, если задан ELEVENLABS_API_KEY, иначе Gemini (GEMINI_API_KEY). Ключи только в .env на сервере.
// Нет ключей или сервис отказал — браузер озвучит сам (src/lib/speak.js).
// Возрастные условия: аккаунт ElevenLabs — только с 18 лет, бесплатный тариф — только некоммерческий;
// Gemini API вдобавок запрещён в приложениях для младше 18. Выключается пустым ключом в .env.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { take } from './budget.js'

export const MAX_TEXT = 2000 // ответы Гаса в чате длиннее вопросов урока
const CACHE_MAX = 500 // файлов; дальше новые записи не сохраняются
const TIMEOUT_MS = 45_000
const URL_TTS = 'https://generativelanguage.googleapis.com/v1beta/interactions'

export class TTSError extends Error { constructor(code, msg) { super(msg); this.code = code } }

// Если в ответе чата повторились почта или телефон ученика, сторонний сервис их не получит
const mask = (s) => s
  .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '…')
  .replace(/(\+7|\b8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}\b/g, '…')

const env = (name, fallback = '') => String(process.env[name] || '').trim() || fallback

// Каждый сервис: как спросить и как достать звук (base64) из ответа
function provider() {
  const eleven = env('ELEVENLABS_API_KEY')
  if (eleven) {
    const model = env('ELEVENLABS_MODEL', 'eleven_v3') // умеет русский и казахский
    const voice = env('ELEVENLABS_VOICE_ID', 'JBFqnCBsd6RMkjVDRZzb')
    return {
      name: 'ElevenLabs', id: `eleven|${model}|${voice}`, ext: 'mp3', type: 'audio/mpeg',
      request: (text) => [`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`,
        { 'xi-api-key': eleven }, { text, model_id: model }],
      // успех — сам файл, ошибка — JSON
      read: async (res) => (res.ok
        ? { audio: Buffer.from(await res.arrayBuffer()).toString('base64') }
        : { error: JSON.stringify(await res.json().catch(() => '')) }),
    }
  }
  const gemini = env('GEMINI_API_KEY')
  if (gemini) {
    const model = env('GEMINI_TTS_MODEL', 'gemini-3.8-flash-lite-tts')
    const voice = env('GEMINI_TTS_VOICE', 'Sulafat')
    return {
      name: 'Gemini', id: `${model}|${voice}`, ext: 'wav', type: 'audio/wav',
      request: (text) => [URL_TTS, { 'x-goog-api-key': gemini }, {
        model,
        input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style: 'warm and friendly teacher, calm pace' }] }] }],
        response_format: { type: 'audio' },
        generation_config: { speech_config: [{ voice }] },
      }],
      read: async (res) => {
        const data = await res.json()
        if (!res.ok) return { error: String(data?.error?.message ?? '') }
        return { audio: data?.steps?.filter((s) => s.type === 'model_output').flatMap((s) => s.content ?? []).find((c) => c.type === 'audio')?.data }
      },
    }
  }
  return null
}
export const ttsReady = () => !!provider()

/** Возвращает { audio, type } — звук в base64 и его формат. Повторные фразы берутся из кэша и не тратят лимит. */
export async function speak(body, { dir, fetchImpl = fetch } = {}) {
  const text = mask(String(body?.text ?? '').replace(/\s+/g, ' ').trim())
  if (!text) throw new TTSError(400, 'Нечего озвучивать.')
  if (text.length > MAX_TEXT) throw new TTSError(400, 'Слишком длинный текст для озвучки.')
  const tts = provider()
  if (!tts) throw new TTSError(503, 'Озвучка не подключена.')

  const file = dir && path.join(dir, `${crypto.createHash('sha256').update(`${tts.id}|${text}`).digest('hex')}.${tts.ext}`)
  if (file && fs.existsSync(file)) return { audio: fs.readFileSync(file).toString('base64'), type: tts.type }

  if (!take('tts', text.length)) throw new TTSError(429, 'Дневной лимит озвучки исчерпан.')

  let res, out
  try {
    const [url, headers, payload] = tts.request(text)
    res = await fetchImpl(url, { method: 'POST', signal: AbortSignal.timeout(TIMEOUT_MS), headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    out = await tts.read(res)
  } catch (e) {
    console.error(`${tts.name} TTS недоступен:`, e.message)
    throw new TTSError(502, 'Сервис озвучки не отвечает.')
  }
  if (!res.ok) {
    // текст ошибки сервиса пишем только в консоль сервера, ученику он не нужен
    console.error(`${tts.name} TTS: ${res.status} ${String(out.error).slice(0, 300)}`)
    throw new TTSError(res.status === 429 ? 429 : 502, res.status === 429 ? 'Лимит озвучки исчерпан.' : 'Сервис озвучки не отвечает.')
  }
  const { audio } = out
  if (!audio) throw new TTSError(502, 'Сервис не вернул звук.')

  if (file) {
    try {
      fs.mkdirSync(dir, { recursive: true })
      if (fs.readdirSync(dir).length < CACHE_MAX) fs.writeFileSync(file, Buffer.from(audio, 'base64'))
    } catch (e) { console.error('Кэш озвучки не записан:', e.message) }
  }
  return { audio, type: tts.type }
}
