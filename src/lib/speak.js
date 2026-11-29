// Озвучка: сервис ИИ через наш сервер, а если его нет или он отказал — голос самого браузера.
// Звучит только по нажатию и только одна фраза за раз.
import { useEffect, useSyncExternalStore } from 'react'
import { getToken } from './api'
import { getLang } from './i18n'

const BASE = import.meta.env.VITE_API_URL ?? ''
const MAX_SERVER = 2000
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null

let current = null // { id, phase: 'load' | 'play' }
let server = false, asked = null
let stopNow = () => {}
let version = 0
const subs = new Set()
const emit = () => { version++; subs.forEach((f) => f()) }
const subscribe = (f) => { subs.add(f); return () => subs.delete(f) }
synth?.addEventListener?.('voiceschanged', emit) // список голосов браузер отдаёт не сразу

// Узнаём у сервера, подключена ли озвучка (один раз на вход в аккаунт)
function checkServer() {
  const token = getToken()
  if (!token || asked === token) return
  asked = token
  fetch(`${BASE}/api/ai/status`, { headers: { Authorization: `Bearer ${token}` } })
    .then((r) => r.json()).then((d) => { server = !!d.tts; emit() }).catch(() => { asked = null })
}

// Русский голос не должен читать казахский текст: берём только голос нужного языка
const browserVoice = (lang) => synth?.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang)) ?? null

export function stop() {
  stopNow(); stopNow = () => {}
  if (current) { current = null; emit() }
}

function sayInBrowser(text, lang, run) {
  const voice = browserVoice(lang)
  if (!voice) { if (current === run) stop(); return }
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice; u.lang = voice.lang; u.rate = 0.95
  u.onend = u.onerror = () => { if (current?.id === run.id) stop() }
  stopNow = () => { u.onend = u.onerror = null; synth.cancel() }
  synth.cancel(); synth.speak(u)
  current = { id: run.id, phase: 'play' }; emit()
}

async function say(id, text) {
  stop()
  const lang = getLang()
  const run = { id, phase: 'load' }
  current = run; emit()
  const token = getToken()
  if (server && token && text.length <= MAX_SERVER) {
    const ctl = new AbortController()
    stopNow = () => ctl.abort()
    try {
      const res = await fetch(`${BASE}/api/ai/tts`, {
        method: 'POST', signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ text }),
      })
      const data = await res.json()
      if (current !== run) return
      if (res.ok && data.audio) {
        const audio = new Audio(`data:${data.type || 'audio/wav'};base64,${data.audio}`)
        audio.onended = () => stop()
        stopNow = () => { audio.onended = null; audio.pause() }
        await audio.play()
        if (current === run) { current = { id, phase: 'play' }; emit() }
        return
      }
    } catch { /* ниже голос браузера */ }
    if (current !== run) return
  }
  sayInBrowser(text, lang, run)
}

/** Состояние одной кнопки озвучки. */
export function useSpeech(id) {
  useSyncExternalStore(subscribe, () => version)
  useEffect(() => { checkServer() }, [])
  useEffect(() => () => { if (current?.id === id) stop() }, [id])
  const phase = current?.id === id ? current.phase : null
  return {
    phase,
    available: server || !!browserVoice(getLang()),
    // смайлики и звёздочки разметки голос читал бы словами
    toggle: (text) => (phase ? stop() : say(id, String(text).replace(/[\p{Extended_Pictographic}️‍*_#`]/gu, '').trim())),
  }
}
