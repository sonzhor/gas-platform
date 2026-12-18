import { useMemo, useState } from 'react'
import QImage from './QImage'
import { Mascot } from './Mascot'
import { optLetter } from '../lib/i18n'
import { play } from '../lib/sound'
import { checkTyped } from '../lib/typed'
import { translateText } from '../lib/i18n'
import { seeded } from '../lib/vary'

// Второй подход к ошибкам урока: те же вопросы ещё раз, варианты в другом порядке.
// На счёт, XP, сердца и интервальное повторение этот подход не влияет: он нужен, чтобы сразу проверить, что ошибка понята.
export default function FixRound({ items, sound = true, onDone }) {
  const list = useMemo(() => items.map((w, n) => {
    if (w.type === 'input' || w.type === 'tf' || !Array.isArray(w.options) || typeof w.answer !== 'number') return w
    const r = seeded(`fix|${w.q}|${n}`)
    const idx = w.options.map((_, i) => i)
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]] }
    return { ...w, options: idx.map((i) => w.options[i]), answer: idx.indexOf(w.answer) }
  }), [items])
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState(null)
  const [typed, setTyped] = useState('')
  const [right, setRight] = useState(0)
  const q = list[i]
  const isInput = q?.type === 'input'
  const [chosen, setChosen] = useState([])
  const multi = q?.type === 'multi'
  const correct = v => isInput ? checkTyped(q, v, translateText)
    : multi ? v.length === q.answer.length && q.answer.every(i => v.includes(i))
    : v === q.answer
  const ok = picked !== null && correct(picked)

  const answer = (v) => {
    if (picked !== null) return
    const good = correct(v)
    play(good ? 'ok' : 'bad', sound)
    if (good) setRight((r) => r + 1)
    setPicked(v)
  }
  const next = () => {
    if (i + 1 >= list.length) return onDone(right)
    setI(i + 1); setPicked(null); setTyped(''); setChosen([])
  }
  if (!q) return null

  return (
    <div className="pop fix-round">
      <small className="kicker"><Icon name="redo" size={14} /> {`Исправляем ошибки · ${i + 1}/${list.length}`}</small>
      <h2 className="question">{q.q}</h2>
      {q.img && <QImage id={q.img} hideLabels={picked === null} />}
      {multi && <small>{translateText('Выберите все верные')}</small>}
      {isInput ? (
        <form className="typed" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) answer(typed.trim()) }}>
          <input autoFocus value={typed} disabled={picked !== null} onChange={(e) => setTyped(e.target.value)} placeholder="Введите ответ" autoComplete="off" spellCheck="false" aria-label="Ваш ответ" className={picked === null ? '' : ok ? 'right' : 'wrong'} />
          {picked === null && <button className="btn" disabled={!typed.trim()}>Проверить</button>}
        </form>
      ) : (
        <div className="options" role="listbox" aria-label="Варианты ответа">
          {q.options.map((o, k) => {
            const active = multi ? chosen.includes(k) : picked === k
            const right = multi ? q.answer.includes(k) : k === q.answer
            const st = picked === null ? active ? 'picked' : '' : right ? 'right' : active ? 'wrong' : 'dim'
            const choose = () => multi ? setChosen(active ? chosen.filter(n => n !== k) : [...chosen, k]) : answer(k)
            return <button key={k} type="button" role="option" aria-selected={active} className={`option ${st}`} disabled={picked !== null} onClick={choose}><span>{optLetter(k)}</span>{o}</button>
          })}
        </div>
      )}
      {multi && picked === null && <button type="button" className="btn" disabled={!chosen.length} onClick={() => answer(chosen)}>Проверить</button>}
      {picked !== null && (
        <div className={`feedback ${ok ? 'right' : 'wrong'}`}>
          <div className="fb-head"><Mascot mood={ok ? 'happy' : 'think'} size={52} /><div><b>{ok ? 'Теперь верно' : 'Ещё не то'}</b></div></div>
          {!ok && isInput && <p>Правильный ответ: <b>{q.answers?.[0]}</b></p>}
          {!ok && !isInput && <p>Верно: <b>{multi ? q.answer.map(k => translateText(q.options[k])).join(', ') : q.options[q.answer]}</b></p>}
          {!ok && !isInput && q.miss?.[q.options[picked]] && <p className="fb-miss">{q.miss[q.options[picked]]}</p>}
          {q.why && <p>{q.why}</p>}
          <button className="btn dark" onClick={next}>{i + 1 >= list.length ? 'Готово' : 'Дальше'}</button>
        </div>
      )}
    </div>
  )
}
