import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'
import { MAX_SECONDS, canRecord, startRecording, transcribe } from '../lib/voice'
import { getToken } from '../lib/api'
import { tr, useLang } from '../lib/i18n'

const BASE = import.meta.env.VITE_API_URL ?? ''
let ready = null // подключено ли распознавание на сервере (спрашиваем один раз)

// Кнопка микрофона в чате: нажал — пишет, нажал ещё раз — расшифровка и отправка Гасу.
export default function VoiceButton({ disabled, onText, onError }) {
  useLang()
  const [ok, setOk] = useState(ready)
  const [mode, setMode] = useState('idle') // idle | rec | wait
  const [sec, setSec] = useState(0)
  const rec = useRef(null), raf = useRef(0), wave = useRef(null), timer = useRef(0)

  useEffect(() => {
    if (ready !== null || !canRecord()) return
    fetch(`${BASE}/api/ai/status`, { headers: { Authorization: `Bearer ${getToken()}` } }).then((r) => r.json()).then((d) => { ready = !!d.stt; setOk(ready) }).catch(() => {})
  }, [])
  useEffect(() => () => { rec.current?.cancel(); cancelAnimationFrame(raf.current); clearInterval(timer.current) }, [])

  const tick = () => { if (wave.current && rec.current) wave.current.style.setProperty('--lv', rec.current.level().toFixed(2)); raf.current = requestAnimationFrame(tick) }
  const finish = async () => {
    const r = rec.current; rec.current = null
    cancelAnimationFrame(raf.current); clearInterval(timer.current)
    if (!r) return
    setMode('wait')
    try { onText(await transcribe(await r.stop())) } catch (e) { onError(tr(e.message)) } finally { setMode('idle') }
  }
  const start = async () => {
    try {
      rec.current = await startRecording()
      setSec(0); setMode('rec'); tick()
      const t0 = Date.now()
      timer.current = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); setSec(s); if (s >= MAX_SECONDS) finish() }, 250)
    } catch { onError(tr('Нет доступа к микрофону. Разрешите его в настройках браузера.')) }
  }
  const cancel = () => { rec.current?.cancel(); rec.current = null; cancelAnimationFrame(raf.current); clearInterval(timer.current); setMode('idle') }

  if (!ok || !canRecord()) return null
  return (
    <>
      {mode === 'rec' && (
        <div className="vb-rec" ref={wave} role="status">
          <i className="vb-dot" /><span>{`0:${String(sec).padStart(2, '0')}`}</span>
          <span className="vb-bars" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <b key={i} style={{ '--k': ((i * 7) % 5) / 5 + 0.3 }} />)}</span>
          <button type="button" className="vb-x" onClick={cancel} aria-label={tr('Отмена')}><Icon name="x" size={16} /></button>
        </div>
      )}
      <button type="button" className={`vb ${mode}`} disabled={disabled || mode === 'wait'} onClick={mode === 'rec' ? finish : start}
        aria-label={tr(mode === 'rec' ? 'Остановить и отправить' : mode === 'wait' ? 'Распознаю речь…' : 'Голосовое сообщение')} title={tr(mode === 'rec' ? 'Остановить и отправить' : 'Голосовое сообщение')}>
        {mode === 'rec'
          ? <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" fillOpacity=".25" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>}
      </button>
    </>
  )
}
