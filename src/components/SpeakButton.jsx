import { useEffect, useId } from 'react'
import { useSpeech } from '../lib/speak'
import { tr, useLang } from '../lib/i18n'
import '../styles/speak.css'

// Склеивает вопрос и варианты в одну фразу: паузы между частями, без двойных знаков.
export const sentences = (parts) => parts.map((s) => String(s).trim()).filter(Boolean).map((s) => (/[.?!…:]$/.test(s) ? s : `${s}.`)).join(' ')

// Кнопка «Озвучить». text — строка или функция, которая соберёт её в момент нажатия.
// Если на этом устройстве озвучить нечем (нет сервера и голоса нужного языка), кнопки нет.
export default function SpeakButton({ text, onPhase }) {
  useLang()
  const { phase, available, toggle } = useSpeech(useId())
  useEffect(() => { onPhase?.(phase === 'play') }, [phase])
  if (!available) return null
  const label = tr(phase ? 'Остановить' : 'Озвучить')
  return (
    <button type="button" className={`speak ${phase ?? ''}`} aria-label={label} title={label} aria-pressed={!!phase}
      onClick={() => toggle(typeof text === 'function' ? text() : text)}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {phase
          ? <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" />
          : <><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></>}
      </svg>
    </button>
  )
}
