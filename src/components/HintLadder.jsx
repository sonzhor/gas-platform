import { useEffect, useRef, useState } from 'react'
import { Mascot } from './Mascot'
import { Beam } from './Fx'
import SpeakButton from './SpeakButton'
import { askHint } from '../lib/ai'
import { tr, translateText, useLang } from '../lib/i18n'
import '../styles/ladder.css'

export const MAX_RUNG = 3
const NAMES = ['Наводящий вопрос', 'Принцип', 'Ключевой факт']

// Карточка Гаса под вопросом: подсказки по ступеням, пока ученик не найдёт ответ сам.
// canReveal — разбор открывается только после новой попытки (или если подсказки кончились и пробовать нечего).
export default function HintLadder({ q, guest, topic, tried, rung, canReveal, onMore, onReveal }) {
  const lang = useLang()
  const [hint, setHint] = useState(null) // { rung, text, source }
  const [talking, setTalking] = useState(false)
  const box = useRef(null)

  useEffect(() => {
    const ctl = new AbortController()
    setHint(null)
    const fallback = q.hints?.[rung - 1]
    askHint({
      question: q.q, topic, rung, lang, tried,
      options: (q.options ?? []).map((o) => translateText(o)),
      // эталон нужен только серверной проверке «не проговорился ли ИИ»; в модель он не уходит
      answers: q.type === 'input' ? (q.answers ?? []).flatMap((a) => [a, translateText(a)]) : [q.options[q.answer], translateText(q.options[q.answer])],
    }, ctl.signal, { guest, fallback: fallback && tr(fallback) }).then((h) => { if (!ctl.signal.aborted) setHint({ rung, ...h }) })
    return () => ctl.abort()
  }, [rung, lang, guest, q])

  useEffect(() => { box.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [hint, rung])

  return (
    <div ref={box} className="ladder" role="status" aria-live="polite">
      {!hint && <Beam duration={2} />}
      <div className="ladder-head">
        <b>{tr('Подумаем вместе')}</b>
        <span className="ladder-steps" aria-label={`${rung} / ${MAX_RUNG}`}>{NAMES.map((n, i) => <i key={n} className={i < rung ? 'on' : ''} />)}</span>
      </div>
      <div className="ladder-body">
        <Mascot mood={!hint ? 'think' : talking ? 'talk' : 'happy'} size={58} />
        <div className="ladder-bubble" key={`${rung}-${!!hint}`}>
          <small>{tr(NAMES[rung - 1])}</small>
          {hint ? <p translate="no">{hint.text}</p> : <p className="ladder-wait" aria-label={tr('Гас думает')}><i /><i /><i /></p>}
          {hint?.source === 'offline' && <em>{tr('Подсказка без ИИ')}</em>}
          {hint && <SpeakButton text={hint.text} onPhase={setTalking} />}
        </div>
      </div>
      <p className="ladder-call">{tr('Выбери ответ ещё раз — сердце за это не списывается.')}</p>
      <div className="ladder-acts">
        {rung < MAX_RUNG && <button type="button" className="btn ghost" disabled={!hint} onClick={onMore}>{tr('Ещё подсказка')}</button>}
        <button type="button" className="ladder-reveal" disabled={!canReveal} onClick={onReveal}>
          {canReveal ? tr('Показать разбор') : tr('Разбор откроется после новой попытки')}
        </button>
      </div>
    </div>
  )
}
