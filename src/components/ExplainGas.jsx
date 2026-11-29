import { useState } from 'react'
import { Sheet } from './ui'
import { Icon } from './Icon'
import { Mascot } from './Mascot'
import { Beam } from './Fx'
import VoiceButton from './VoiceButton'
import SpeakButton from './SpeakButton'
import { lessonPoints } from './LessonIntro'
import { askExplain, saveExplained } from '../lib/explain'
import { celebrate } from '../lib/fx'
import { tr, translateText, useLang } from '../lib/i18n'
import '../styles/explain.css'

const LEVELS = ['Только начало', 'Частично', 'Хорошо', 'Отлично']
const MOOD = ['think', 'happy', 'cheer', 'proud']

// «Объясни Гасу»: метод Фейнмана. Объяснить своими словами — лучший способ проверить, понял ли ты тему.
function Explain({ lesson, close }) {
  useLang()
  const topic = translateText(lesson.title)
  const points = lessonPoints(lesson)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [res, setRes] = useState(null) // ответ Гаса
  const [phase, setPhase] = useState('write') // write → result → reply → final
  const [first, setFirst] = useState('') // объяснение первого раунда

  const check = async (value = text) => {
    const v = value.trim()
    if (!v || busy) return
    setBusy(true); setErr(null)
    try {
      const reply = phase === 'reply'
      const r = await askExplain(topic, points, reply ? first : v, reply ? { question: res.question, reply: v } : undefined)
      if (!reply) setFirst(v)
      setRes(r); setText(''); setPhase(reply ? 'final' : 'result')
      saveExplained(lesson.id, lesson.title, r.level)
      if (r.level === 3) celebrate(0)
    } catch (e) { setErr(tr(e.message)) } finally { setBusy(false) }
  }
  const again = () => { setPhase('reply'); setText('') }

  return (
    <div className="exg">
      {busy && <Beam duration={2} />}
      <header className="exg-head">
        <Mascot mood={busy ? 'think' : res ? MOOD[res.level] : 'wave'} size={64} />
        <div>
          <small>{tr('Объясни Гасу')}</small>
          <h2 translate="no">{topic}</h2>
        </div>
      </header>

      {(phase === 'write' || phase === 'reply') && (
        <p className="exg-task">{phase === 'write'
          ? tr('Представь, что объясняешь тему другу. Напиши или скажи 2–4 предложения своими словами — Гас подскажет, чего не хватает.')
          : tr('Ответь на вопрос Гаса своими словами.')}</p>
      )}

      {res && (
        <section className="exg-res" aria-live="polite">
          <div className="exg-meter" aria-label={`${tr('Понимание')}: ${tr(LEVELS[res.level])}`}>
            <div className="exg-meter-t"><b>{tr('Понимание')}</b><em>{tr(LEVELS[res.level])}</em></div>
            <div className="exg-bars">{LEVELS.map((_, i) => <i key={i} className={i <= res.level ? 'on' : ''} style={{ '--d': `${i * 0.12}s` }} />)}</div>
          </div>
          {res.praise && <p className="exg-praise" translate="no">{res.praise}</p>}
          {res.good.length > 0 && <div className="exg-list ok"><small>{tr('Что получилось')}</small><ul translate="no">{res.good.map((g, i) => <li key={i}><Icon name="check" size={16} />{g}</li>)}</ul></div>}
          {res.gaps.length > 0 && <div className="exg-list gap"><small>{tr('Чего не хватает')}</small><ul translate="no">{res.gaps.map((g, i) => <li key={i}><Icon name="bulb" size={16} />{g}</li>)}</ul></div>}
          {res.question && (
            <div className="exg-q">
              <Mascot mood="happy" size={40} anim={false} />
              <div className="exg-bubble"><p translate="no">{res.question}</p><SpeakButton text={res.question} /></div>
            </div>
          )}
          {res.source === 'offline' && <em className="exg-off">{tr('Разбор без ИИ: Гас сравнил объяснение с конспектом урока.')}</em>}
        </section>
      )}

      {(phase === 'write' || phase === 'reply') && (
        <form className="exg-in ai-in" onSubmit={(e) => { e.preventDefault(); check() }}>
          <textarea rows={3} value={text} maxLength={1200} onChange={(e) => setText(e.target.value)} disabled={busy}
            placeholder={tr(phase === 'write' ? 'Например: «Широта — это…»' : 'Твой ответ…')} aria-label={tr('Твоё объяснение')} />
          {!text.trim() && <VoiceButton disabled={busy} onText={(t) => { setText(t); check(t) }} onError={setErr} />}
          <button type="submit" disabled={busy || !text.trim()} aria-label={tr('Проверить')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
          </button>
        </form>
      )}
      {err && <p className="ai-err" role="alert">{err}</p>}

      {(phase === 'result' || phase === 'final') && (
        <div className="exg-foot">
          {phase === 'result' && res.question && res.level < 3 && <button type="button" className="btn" onClick={again}>{tr('Ответить на вопрос Гаса')}</button>}
          {phase === 'result' && res.level === 3 && res.question && <button type="button" className="btn ghost" onClick={again}>{tr('Принять вызов')}</button>}
          <button type="button" className={`btn ${phase === 'result' && res.question ? 'ghost' : ''}`} onClick={close}>{tr('Готово')}</button>
        </div>
      )}
      <p className="ai-note">{tr('Гас — это ИИ и может ошибаться. Объяснение уходит на сервер только для разбора.')}</p>
    </div>
  )
}

export default function ExplainGas({ lesson, onClose }) {
  return <Sheet tall onClose={onClose}>{(close) => <Explain lesson={lesson} close={close} />}</Sheet>
}
