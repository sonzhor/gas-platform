// Запись голосового сообщения в браузере и расшифровка через наш сервер (/api/ai/stt).
import { getToken } from './api'
import { getLang } from './i18n'

const BASE = import.meta.env.VITE_API_URL ?? ''
export const MAX_SECONDS = 45
export const canRecord = () => typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'
const pickType = () => ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported?.(t)) ?? ''

/** Начинает запись. Возвращает { stop(): Promise<Blob>, cancel(), level(): 0..1 } */
export async function startRecording() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
  const type = pickType()
  const rec = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 24000 })
  const chunks = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  // уровень громкости для «волны» на кнопке
  let analyser, buf, ctx
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    analyser = ctx.createAnalyser(); analyser.fftSize = 256
    ctx.createMediaStreamSource(stream).connect(analyser)
    buf = new Uint8Array(analyser.frequencyBinCount)
  } catch { /* без волны */ }
  const release = () => { stream.getTracks().forEach((t) => t.stop()); ctx?.close().catch(() => {}) }
  rec.start(250)
  return {
    level: () => { if (!analyser) return 0; analyser.getByteFrequencyData(buf); return Math.min(1, buf.reduce((a, b) => a + b, 0) / buf.length / 90) },
    stop: () => new Promise((ok) => { rec.onstop = () => { release(); ok(new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' })) }; rec.stop() }),
    cancel: () => { rec.onstop = release; try { rec.stop() } catch { release() } },
  }
}

const toBase64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = no; r.readAsDataURL(blob) })

/** Отправляет запись на расшифровку и возвращает текст. Бросает Error с понятным сообщением. */
export async function transcribe(blob) {
  const res = await fetch(`${BASE}/api/ai/stt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: JSON.stringify({ audio: await toBase64(blob), mime: blob.type, lang: getLang() }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.text) throw new Error(data.error || 'Не удалось распознать речь.')
  return data.text
}
