import { useEffect, useRef, useState } from 'react'
import { INFO } from '../data/capitals'
import { findPool } from '../data/practice'
import { BLITZ_IDS, seededDeck as deckBySeed } from '../data/blitzDeck'
import { nameOf } from '../data/world'
import { play } from '../lib/sound'
import { tr } from '../lib/i18n'
import Confetti from './Confetti'
import { Icon, Tile } from './Icon'
import WorldMap from './WorldMap'

// Блиц: 60 секунд, находите страны на глобусе. Верно = +1, ошибка = −3 секунды.
const TIME = 60, PENALTY = 3
const deck = () => [...findPool].sort(() => Math.random() - 0.5)
// Одинаковая колода у обоих участников дуэли: перемешиваем детерминированно по seed
// Колода берётся из общего модуля: сервер по тому же seed пересчитывает очки
const byId = new Map(findPool.map((c) => [c.id, c]))
const seededDeck = (seed) => deckBySeed(seed, BLITZ_IDS).map((id) => byId.get(id)).filter(Boolean)

export default function Blitz({ record, rival = null, duel = null, sound, onFinish, onExit }) {
  const [phase, setPhase] = useState('ready') // ready | play | over
  const [left, setLeft] = useState(TIME)
  const [score, setScore] = useState(0)
  const [miss, setMiss] = useState(0)
  const [combo, setCombo] = useState(0)
  const [picked, setPicked] = useState(null)
  const [i, setI] = useState(0)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [dres, setDres] = useState(null) // итог дуэли с сервера
  const cards = useRef(deck()), endAt = useRef(0), saved = useRef(false)
  const picks = useRef([]), base = useRef(0) // нажатия в дуэли: [{ id, t }], t — мс от старта по серверу
  const [resumed, setResumed] = useState(false)
  const target = cards.current[i % cards.current.length]

  const start = async () => {
    let seed = null
    if (duel) { // в дуэли попытка одна: сервер фиксирует старт и выдаёт общий seed
      setBusy(true); setErr('')
      try {
        const r = await duel.begin()
        seed = r.seed
        base.current = Date.now() - (r.elapsed || 0) // время попытки идёт по серверу: после обновления страницы продолжаем с остатком
        setResumed(!!r.resume)
      } catch (e) { setErr(e.message || 'Не удалось начать дуэль.'); setBusy(false); return }
      setBusy(false)
    }
    picks.current = []
    cards.current = seed ? seededDeck(seed) : deck(); endAt.current = seed ? base.current + TIME * 1000 : Date.now() + TIME * 1000; saved.current = false
    setScore(0); setMiss(0); setCombo(0); setPicked(null); setI(0); setLeft(Math.max(0, (endAt.current - Date.now()) / 1000)); setPhase('play'); play('click', sound)
  }
  useEffect(() => {
    if (phase !== 'play') return
    const t = setInterval(() => {
      const l = Math.max(0, (endAt.current - Date.now()) / 1000)
      setLeft(l)
      if (l <= 0) setPhase('over')
    }, 100)
    return () => clearInterval(t)
  }, [phase])
  useEffect(() => { // результат сохраняем один раз
    if (phase === 'over' && !saved.current) {
      saved.current = true; play('finish', sound); onFinish(score, miss)
      if (duel) duel.submit(score, miss, picks.current).then(setDres).catch((e) => setDres({ error: e.message || 'Не удалось отправить результат.' }))
    }
  }, [phase])

  const judge = (id) => {
    if (phase !== 'play' || picked !== null) return
    setPicked(id)
    if (duel) picks.current.push({ id, t: Date.now() - base.current })
    if (id === target.id) {
      setScore((s) => s + 1); setCombo((c) => { play(c + 1 >= 3 ? 'combo' : 'ok', sound); return c + 1 })
    } else {
      setMiss((m) => m + 1); setCombo(0); endAt.current -= PENALTY * 1000; play('bad', sound)
    }
    setTimeout(() => { setPicked(null); setI((n) => n + 1) }, id === target.id ? 600 : 1000)
  }

  const isRecord = score > record
  if (phase === 'ready') return (
    <section className="lesson">
      <header className="top"><button className="icon" onClick={onExit} aria-label="Выйти"><Icon name="x" size={20} /></button></header>
      <div className="pop center">
        <Tile name="timer" color="#f59e0b" size={84} />
        <h1>{duel ? `${tr('Дуэль')}: ${duel.name}` : 'Блиц'}</h1>
        {duel && <p className="text">{tr('Одна попытка на 60 секунд. Страны те же, что у соперника, — побеждает тот, кто найдёт больше.')}</p>}
        {!duel && <p className="text">60 секунд. Находите названные страны на глобусе: верный ответ даёт +1 очко, ошибка отнимает {PENALTY} секунды. Вращайте глобус пальцем, приближайте щипком.</p>}
        {rival
          ? <p className="bz-rival"><Icon name="zap" size={16} />{duel ? `${tr('Счёт соперника')}: ` : `${tr('Вызов')}: ${tr('побейте рекорд')} `}<b>{duel ? rival.score : rival.name}</b>{duel ? '' : <> — <b>{rival.score}</b></>}</p>
          : <p className="hint-keys">Ваш рекорд: {record}</p>}
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn" onClick={start} disabled={busy}>{busy ? tr('Подождите…') : duel ? tr('Начать дуэль') : rival ? tr('Принять вызов') : 'Старт'}</button>
        <button className="btn ghost" onClick={onExit}>{tr('Назад')}</button>
      </div>
    </section>
  )
  if (phase === 'over') return (
    <section className="lesson">
      <div className="pop center result">
        {(isRecord || (!duel && rival && score > rival.score) || dres?.result === 'win') && <Confetti />}
        <Tile name={isRecord ? 'trophy' : 'timer'} color="#f59e0b" size={84} />
        <h1>{isRecord ? 'Новый рекорд!' : 'Время вышло'}</h1>
        <div className="bigscore">{score}</div>
        <p className="text">найдено стран · ошибок: {miss} · +{score * 5} XP{!isRecord && record > 0 ? ` · рекорд ${record}` : ''}</p>
        {duel && (
          <div className={`duel-res ${dres?.result ?? ''}`} role="status">
            {!dres && <p>{tr('Отправляем результат…')}</p>}
            {dres?.error && <p className="error">{dres.error}</p>}
            {dres?.result && <><b>{tr(dres.result === 'win' ? 'Победа!' : dres.result === 'loss' ? 'Поражение' : 'Ничья')}</b><span>{dres.mine.score} : {dres.theirs.score}</span></>}
            {dres && !dres.error && !dres.result && <><b>{tr('Результат отправлен')}</b><span>{tr('Как только соперник сыграет, итог появится во вкладке «Дуэли».')}</span></>}
          </div>
        )}
        {!duel && rival && (
          <p className={`bz-rival ${score > rival.score ? 'win' : ''}`}>
            {score > rival.score
              ? <>{tr('Вы обошли')} <b>{rival.name}</b>: {score} {tr('против')} {rival.score}</>
              : <>{tr('До победы над')} <b>{rival.name}</b> {tr('не хватило')} <b>{rival.score - score + 1}</b></>}
          </p>
        )}
        {!duel && <button className="btn" onClick={start}>Ещё раз</button>}
        <button className={duel ? 'btn' : 'btn ghost'} onClick={onExit}>{duel ? tr('К дуэлям') : 'Выйти'}</button>
      </div>
    </section>
  )
  return (
    <section className="lesson">
      <header className="top">
        <button className="icon" onClick={() => { if (!duel || confirm(tr('Выйти? Попытка в дуэли одна, она будет потеряна.'))) onExit() }} aria-label="Выйти"><Icon name="x" size={20} /></button>
        <div className={`bar flex ${left < 10 ? 'low' : ''}`}><i style={{ width: `${(left / TIME) * 100}%`, transition: 'none' }} /></div>
        <div className="pills">
          {combo >= 2 && <span className="chip hot" key={combo}><Icon name="flame" size={14} />×{combo}</span>}
          {resumed && <span className="chip" title={tr('Попытка продолжается: время идёт с первого старта')}><Icon name="redo" size={14} />{tr('продолжение')}</span>}
          <span className="chip"><Icon name="target" size={14} />{score}{rival ? ` / ${rival.score + 1}` : ''}</span>
        </div>
      </header>
      <div className="pop">
        <small className="kicker"><Icon name="timer" size={14} /> {Math.ceil(left)} с</small>
        <h2 className="question">Найдите: {nameOf(target.id)}</h2>
        <WorldMap region="world" picked={picked} answer={target.id} onSelect={judge} />
        <p className="hint-keys">{picked !== null ? (picked === target.id ? 'Верно!' : `Ошибка −${PENALTY} с. Это ${nameOf(target.id)}, столица — ${INFO[target.id].cap}`) : 'Коснитесь страны на глобусе'}</p>
      </div>
    </section>
  )
}
