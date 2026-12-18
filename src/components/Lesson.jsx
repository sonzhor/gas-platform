import { useEffect, useRef, useState } from 'react'
import { nameOf } from '../data/world'
import { XP_PER_ANSWER } from '../lib/store'
import { play } from '../lib/sound'
import { Icon } from './Icon'
import WorldMap from './WorldMap'
import { tr, optLetter } from '../lib/i18n'
import { rememberSeen } from '../lib/seen'
import Confetti from './Confetti'
import QImage, { LESSON_IMG } from './QImage'
import { Mascot } from './Mascot'
import { reaction, resultLine } from '../lib/gas'
import { Inf, Sheet } from './ui'
import { checkTyped } from '../lib/typed'
import { translateText } from '../lib/i18n'
import { ChallengeTimer } from './ProMedia'
import FixRound from './FixRound'
import HintLadder, { MAX_RUNG } from './HintLadder'
import SpeakButton, { sentences } from './SpeakButton'
import { Sparkles } from './Fx'
import { celebrate } from '../lib/fx'
import { OrderTask, MatchTask } from './Tasks'
import { islandName } from '../data/islands'
import LessonIntro, { lessonPoints } from './LessonIntro'
import ExplainGas from './ExplainGas'
import { topicFig } from '../lib/topicfig'

// Задания на карте, порядок и пары не переигрываются в «Исправить ошибки»: там только вопросы с вариантами и вводом
const fixable = (w) => !['map', 'mapid', 'order', 'match'].includes(w.type)

// Разбор конкретной ошибки: пояснение к выбранному неверному варианту (если оно написано для этого вопроса)
function pickedMiss(q, picked, isMulti, isInput, isMap) {
  if (!q.miss || isMulti || isInput || isMap || typeof picked !== 'number') return null
  return q.miss[q.options[picked]] ?? null
}

// Число «набегает» от нуля — награда видна, а не просто появляется
function CountUp({ to, ms = 900 }) {
  const [v, setV] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? to : 0))
  useEffect(() => {
    if (v === to) return
    let frame, t0
    const tick = (t) => {
      t0 ??= t
      const k = Math.min(1, (t - t0) / ms)
      setV(Math.round(to * (1 - (1 - k) ** 3)))
      if (k < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    // вкладка в фоне не даёт кадров — итог всё равно должен оказаться верным
    const done = setTimeout(() => setV(to), ms + 400)
    return () => { cancelAnimationFrame(frame); clearTimeout(done) }
  }, [to])
  return v
}

export default function Lesson({ lesson, bookmarked, onBookmark, guest, calcXp, repeat, hearts, sound = true, onLoseHeart, onOpenPro, onFinish, onExit, getNext }) {
  const qs = lesson.questions
  const [step, setStep] = useState(-1) // -1 = объяснение/конспект, qs.length = итог
  const [explainOpen, setExplainOpen] = useState(false) // «Объясни Гасу» на итогах
  const cards = lesson.cards ?? null
  const [ci, setCi] = useState(0) // номер карточки конспекта
  const [picked, setPicked] = useState(null)
  const [sel, setSel] = useState(null)
  const [score, setScore] = useState(0)
  const [wrong, setWrong] = useState([])
  const [combo, setCombo] = useState(0)
  const [run, setRun] = useState(0) // неверных подряд — для слов поддержки
  const pro = hearts === Infinity // безлимит сердец есть только у Pro
  const [hints, setHints] = useState(pro ? 3 : 1)
  const [retried, setRetried] = useState(false) // Pro: «второй шанс» — один раз за урок
  const [chance, setChance] = useState(false) // показан ли сейчас второй шанс
  const [faded, setFaded] = useState([])
  const [hinted, setHinted] = useState(false)
  const [dead, setDead] = useState(hearts <= 0)
  const [localHearts, setLocalHearts] = useState(hearts)
  const [confirmExit, setConfirmExit] = useState(false)
  const [fixOpen, setFixOpen] = useState(false)
  const [fixed, setFixed] = useState(null) // сколько ошибок исправлено во втором подходе
  // Итог фиксируем до сохранения: после onFinish урок уже «пройден», и пересчёт дал бы половину XP
  const [earned, setEarned] = useState(null) // { xp, repeat }
  // Лесенка подсказок: после ошибки ответ не показываем, а помогаем дойти до него самому
  const [help, setHelp] = useState(null) // { tried: [варианты], rung }
  const [ladders, setLadders] = useState(0) // на скольких вопросах включалась лесенка
  const [helped, setHelped] = useState(0) // сколько из них решено с подсказкой
  const fb = useRef(null)
  const nextBtn = useRef(null)

  // Если в уроке уже есть прогресс — спрашиваем, точно ли выйти
  const hasProgress = (step >= 0 && step < qs.length) || (step === -1 && !!cards && ci > 0)
  const tryExit = () => (hasProgress ? setConfirmExit(true) : onExit())
  const tryExitRef = useRef(tryExit)
  tryExitRef.current = tryExit
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape' && !confirmExit && !explainOpen && !document.querySelector('[role=dialog]')) tryExitRef.current() }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [confirmExit, explainOpen])

  const q = qs[step]
  const pic = lesson.img || LESSON_IMG[lesson.id] || topicFig(lesson) || lesson.fig // своя картинка, по теме урока или иллюстрация главы
  const isMap = q?.type === 'map'
  const isShow = q?.type === 'mapid'
  const isInput = q?.type === 'input'
  const isOrder = q?.type === 'order', isMatch = q?.type === 'match', isTask = isOrder || isMatch
  const [typed, setTyped] = useState('')
  const stars = score === qs.length ? 3 : score >= qs.length * 0.6 ? 2 : score > 0 ? 1 : 0

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [ci, step, fixOpen])
  useEffect(() => {
    if (picked === null) return
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.calm === 'on'
    fb.current?.scrollIntoView({ behavior: calm ? 'instant' : 'smooth', block: 'nearest' })
    nextBtn.current?.focus({ preventScroll: true })
  }, [picked])

  // Клавиатура: 1–3 / АБВ, Enter, H — подсказка
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey || dead || confirmExit || explainOpen || fixOpen) return
      if (e.target.closest?.('input, textarea, select, [role=dialog]')) return
      if (e.target.closest?.('button, summary') && ['Enter', ' '].includes(e.key)) return
      if (step < 0) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cards && ci < cards.length - 1 ? setCi(ci + 1) : setStep(0) }
        return
      }
      if (step >= qs.length) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onExit() }
        return
      }
      if (picked !== null) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next() }
        return
      }
      if (isMap || isInput || isTask) return
      const map = { '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, '6': 5, 'а': 0, 'б': 1, 'в': 2, 'г': 3, 'a': 0, 'b': 1, 'c': 2, 'd': 3 }
      const i = map[e.key.toLowerCase()]
      if (i != null && i < (q?.options?.length ?? 0) && !faded.includes(i) && !help?.tried.includes(i)) {
        e.preventDefault()
        answer(i)
      }
      if ((e.key === 'h' || e.key === 'H' || e.key === 'п' || e.key === 'П') && hints) {
        e.preventDefault()
        hint()
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  const isMulti = q?.type === 'multi' && Array.isArray(q.answer)
  const isCorrect = (i) => {
    if (isMulti) {
      const a = [...q.answer].sort().join(',')
      const b = [...(Array.isArray(i) ? i : [i])].sort().join(',')
      return a === b
    }
    if (isInput) return checkTyped(q, i, translateText)
    if (isTask) return !!i?.ok
    return i === q.answer
  }

  // Только там, где после ошибки ещё есть что выбирать. Проверки и Pro-туры идут как экзамен — без помощи.
  const ladderOk = !!q && !lesson.test && !lesson.proChallenge && !isMulti && !isMap && !isShow && !isTask && (isInput || q.options?.length >= 3)
  const canReveal = !!help && (help.tried.length >= 2 || (!isInput && q?.options?.length - help.tried.length - faded.length <= 1))

  const answer = (i) => {
    if (picked !== null) return
    // multi: toggle selection until confirm
    if (isMulti && !Array.isArray(i)) {
      setSel((prev) => {
        const cur = Array.isArray(prev) ? prev : []
        return cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]
      })
      return
    }
    const choice = isMulti ? (Array.isArray(i) ? i : sel) : i
    if (isMulti && (!Array.isArray(choice) || !choice.length)) return
    // Повторная попытка с подсказкой: сердце не списывается, в счёт «сам» не идёт
    if (help) {
      if (isCorrect(choice)) {
        setPicked(choice); setHelped((n) => n + 1); setRun(0)
        play('ok', sound); celebrate()
      } else {
        setHelp({ tried: [...help.tried, choice], rung: Math.min(MAX_RUNG, help.rung + 1) })
        setTyped('')
        play('bad', sound)
      }
      return
    }
    // Pro: первая ошибка в уроке не раскрывает ответ — можно попробовать ещё раз, неверный вариант гаснет
    if (pro && !retried && !isCorrect(choice)) {
      setRetried(true); setChance(true); setCombo(0)
      if (typeof choice === 'number') setFaded((f) => [...f, choice])
      if (isMulti) setSel(null)
      play('bad', sound)
      return
    }
    setChance(false)
    const coach = ladderOk && !isCorrect(choice)
    if (coach) { setHelp({ tried: [choice], rung: 1 }); setLadders((n) => n + 1); setTyped('') }
    else setPicked(isMulti ? choice : i)
    if (isCorrect(choice)) {
      setScore((s) => s + 1)
      setRun(0)
      celebrate(XP_PER_ANSWER)
      setCombo((c) => {
        const n = c + 1
        play(n >= 3 ? 'combo' : 'ok', sound)
        return n
      })
    } else {
      setCombo(0)
      setRun((r) => r + 1)
      play('bad', sound)
      const nextH = typeof localHearts === 'number' ? Math.max(0, +(localHearts - 0.5).toFixed(1)) : localHearts
      setLocalHearts(nextH)
      onLoseHeart()
      setWrong((w) => [...w, {
        q: q.q, type: q.type, target: q.target, region: q.region, img: q.img, answers: q.answers,
        options: q.options, answer: isInput ? q.answers[0] : isOrder ? q.items.join(' → ') : isMatch ? q.pairs.map((x) => x.join(' — ')).join('; ') : q.answer, why: q.why, miss: q.miss,
        picked: isInput ? String(choice) : isTask ? choice.text : isMap ? (q.shapes ? islandName(choice) : nameOf(choice)) : (Array.isArray(choice) ? choice.map((x) => q.options[x]).join(', ') : q.options[choice]),
      }])
    }
  }

  const hint = () => {
    if (!q || !hints || picked !== null || hinted || faded.length || help) return
    setHints((h) => h - 1)
    play('click', sound)
    if (isMap || isInput || isTask) return setHinted(true)
    const correct = isMulti ? q.answer : [q.answer]
    const pool = q.options.map((_, i) => i).filter(x => !correct.includes(x))
    if (isMulti) setSel(selected => selected?.filter(x => x !== pool[0]) ?? null)
    setFaded(pool.slice(0, 1))
  }

  const next = () => {
    const last = step === qs.length - 1
    if (!last && localHearts <= 0) return setDead(true)
    if (last) {
      play(score === qs.length ? 'finish' : 'ok', sound)
      rememberSeen(qs)
      setEarned({ xp: calcXp(score), repeat })
      onFinish(lesson, score, wrong)
    }
    setPicked(null)
    setSel(null)
    setFaded([])
    setHinted(false)
    setTyped('')
    setChance(false)
    setHelp(null)
    setStep(step + 1)
  }

  if (dead) return (
    <section className="lesson">
      <div className="pop center">
        <Mascot mood="oops" size={112} />
        <h1>Сердца закончились</h1>
        <p className="text">За ошибку списывается половина сердца. Все 10 сердец восстановятся за 2 часа (по сердцу каждые 12 минут). С GAS Pro — безлимит, и можно тренироваться без пауз.</p>
        <button className="btn gold" onClick={onOpenPro}>Открыть GAS Pro</button>
        <button className="btn ghost" onClick={onExit}>На главную</button>
      </div>
    </section>
  )

  const theorySteps = cards?.length ?? 1
  const progress = step < 0 ? ci : theorySteps + step + Number(picked !== null)
  const total = theorySteps + qs.length
  const showNotes = q && !lesson.test && !lesson.proChallenge && !lesson.practice && !lesson.review
  return (
    <section className={`lesson study-session ${lesson.proChallenge ? 'pro-ch' : ''}`}>
      <header className="top">
        <button className="icon" onClick={tryExit} aria-label="Выйти"><Icon name="x" size={20} /></button>
        <div className="bar flex" role="progressbar" aria-label={tr('Прогресс урока')} aria-valuemin={0} aria-valuemax={total} aria-valuenow={progress}>
          <i style={{ width: `${progress / total * 100}%` }} />
        </div>
        {lesson.proChallenge && step >= 0 && step < qs.length && (
          <ChallengeTimer seconds={lesson.timeLimit || 180} onExpire={() => setStep(qs.length)} />
        )}
        <div className="pills">
          {lesson.demoPro && <span className="chip demo-pro" title={tr('Демо GAS Pro: подписка не оформлена')}><Icon name="crown" size={14} />{tr('Демо')}</span>}
          {combo >= 2 && <span className="chip hot" key={combo}><Icon name="flame" size={14} />×{combo}</span>}
          {onBookmark && step < 0 && (
            <button type="button" className="icon study-mark" aria-pressed={bookmarked} aria-label={tr(bookmarked ? 'Убрать из закладок' : 'В закладки')} onClick={onBookmark}>
              <Icon name={bookmarked ? 'saved' : 'bookmark'} size={18} />
            </button>
          )}
          {q && <button className="chip" disabled={!hints || picked !== null || hinted || faded.length > 0 || !!help || (isMulti && q.answer.length === q.options.length)} onClick={hint} aria-label="Подсказка">
            <Icon name="bulb" size={20} />{hints}
          </button>}
          <span className="chip heart" key={`h${localHearts}`}><Icon name="heart" size={20} />{localHearts === Infinity ? <Inf size={18} /> : (Number.isInteger(localHearts) ? localHearts : localHearts.toFixed(1))}</span>
        </div>
      </header>

      {step === -1 && cards && (
        <div key={ci} className="pop reader rd3">
          <small className="kicker" style={{ '--c': lesson.color }}><Icon name={lesson.read ? 'book' : 'bulb'} size={14} /> {`${lesson.read ? 'Конспект' : 'Объяснение'} · ${ci + 1}/${cards.length}`}</small>
          {ci === 0 && lesson.goal && <div className="rd-goal"><Icon name="target" size={18} /><div><small>Цель урока</small><p>{lesson.goal}</p></div></div>}
          <div className="study-title">
            <h1>{cards[ci].h}</h1>
            <SpeakButton text={() => sentences([cards[ci].h, cards[ci].p, cards[ci].key, cards[ci].fact].filter(Boolean).map(translateText))} />
          </div>
          {(cards[ci].fig || (ci === 0 && pic)) && <QImage study key={cards[ci].fig || pic} id={cards[ci].fig || pic} />}
          <p className="text">{cards[ci].p}</p>
          {cards[ci].example && (
            <div className="rd-example">
              <small>Разберём пример</small>
              <p className="rd-task">{cards[ci].example.task}</p>
              <ol>{cards[ci].example.steps.map((t, i) => <li key={i}>{t}</li>)}</ol>
              <p className="rd-answer">Ответ: <b>{cards[ci].example.answer}</b></p>
            </div>
          )}
          {cards[ci].key && <div className="rd-say"><Mascot mood={ci === cards.length - 1 ? 'cheer' : 'happy'} size={52} /><div className="bubble"><small>Запомните</small><b>{cards[ci].key}</b></div></div>}
          {cards[ci].fact && <div className="rd-fact"><Icon name="bulb" size={18} /><div><small>Интересно</small><p>{cards[ci].fact}</p></div></div>}
          <div className="study-index">{cards.map((card, i) =>
            <button type="button" key={i} aria-label={tr(card.h)} title={tr(card.h)} aria-current={i === ci ? 'step' : undefined} onClick={() => setCi(i)}><i /></button>
          )}</div>
          <div className="rd-nav">
            {ci > 0 && <button className="btn ghost" onClick={() => setCi(ci - 1)}>{tr('Назад')}</button>}
            <button className="btn" onClick={() => { play('click', sound); ci < cards.length - 1 ? setCi(ci + 1) : setStep(0) }}>{ci < cards.length - 1 ? tr('Дальше') : `Проверить себя · ${qs.length} вопр.`}</button>
          </div>
        </div>
      )}

      {step === -1 && !cards && <LessonIntro lesson={lesson} pic={pic} qs={qs.length} xp={calcXp(qs.length)} onStart={() => { play('click', sound); setStep(0) }} />}

      {q && (
        <div key={step} className="pop">
          <small className="kicker">
            {isMap || isShow
              ? <><Icon name="map" size={14} /> Задание на карте</>
              : isInput
                ? <><Icon name="edit" size={14} /> Впишите ответ · {step + 1}/{qs.length}</>
              : isOrder
                ? <><Icon name="list" size={14} /> {tr('Расставьте по порядку')} · {step + 1}/{qs.length}</>
              : isMatch
                ? <><Icon name="repeat" size={14} /> {tr('Соедините пары')} · {step + 1}/{qs.length}</>
              : isMulti
                ? <><Icon name="check" size={14} /> Выберите все верные · {step + 1}/{qs.length}</>
                : `Вопрос ${step + 1} из ${qs.length}`}
          </small>
          <h2 className="question">{q.q}</h2>
          <div className="q-speak"><SpeakButton key={step} text={() => sentences([q.q, ...(q.options ?? [])].map((s) => translateText(String(s))))} /></div>
          {chance && picked === null && <p className="chance" role="status"><Icon name="redo" size={16} /><span><b>{tr('Не то — второй шанс')}</b>{tr('Pro: ошибка не засчитана, попробуйте ещё раз')}</span></p>}
          {q.img && <QImage id={q.img} hideLabels={picked === null} />}
          {isInput ? (
            <form className="typed" onSubmit={(e) => { e.preventDefault(); if (typed.trim() && picked === null) answer(typed.trim()) }}>
              <input autoFocus value={typed} disabled={picked !== null} onChange={(e) => setTyped(e.target.value)} placeholder="Введите ответ" autoComplete="off" autoCapitalize="sentences" spellCheck="false" aria-label="Ваш ответ"
                className={picked === null ? '' : isCorrect(picked) ? 'right' : 'wrong'} />
              {hinted && picked === null && <small className="typed-hint">Подсказка: {translateText(String(q.answers[0])).length} букв, начинается на «{translateText(String(q.answers[0]))[0].toUpperCase()}»</small>}
              {picked === null && <button className="btn" disabled={!typed.trim()}>Проверить</button>}
              {picked !== null && !isCorrect(picked) && <small className="typed-hint">Правильный ответ: <b>{q.answers[0]}</b></small>}
            </form>
          ) : isTask ? (
            isOrder
              ? <OrderTask key={step} q={q} done={picked !== null} hinted={hinted} onSubmit={answer} />
              : <MatchTask key={step} q={q} done={picked !== null} hinted={hinted} onSubmit={answer} />
          ) : isMap ? (
            <>
              <WorldMap region={q.region} shapes={q.shapes} picked={picked} answer={q.answer} selected={sel} onSelect={setSel} hinted={hinted} />
              {picked === null && (
                <button className="btn" disabled={!sel} onClick={() => answer(sel)}>Проверить</button>
              )}
            </>
          ) : (
            <>
              {isShow && <WorldMap mode="show" shapes={q.shapes} answer={q.target} />}
              <div className="options" role="listbox" aria-label="Варианты ответа">
                {q.options.map((o, i) => {
                  const multiOn = isMulti && Array.isArray(sel) && sel.includes(i)
                  const rightSet = isMulti && Array.isArray(q.answer) ? q.answer : [q.answer]
                  const missed = !!help?.tried.includes(i)
                  const s = picked === null
                    ? (missed ? 'wrong' : faded.includes(i) ? 'dim' : multiOn ? 'picked' : '')
                    : rightSet.includes(i) ? 'right' : (Array.isArray(picked) ? picked.includes(i) : picked === i) || missed ? 'wrong' : 'dim'
                  return (
                    <button
                      key={i}
                      role="option"
                      className={`option ${s}`}
                      disabled={faded.includes(i) || missed || picked !== null}
                      onClick={() => answer(i)}
                      aria-selected={picked === i || multiOn}
                    >
                      <span>{isMulti ? (multiOn || (picked !== null && rightSet.includes(i)) ? '✓' : '○') : optLetter(i)}</span>{o}
                    </button>
                  )
                })}
              </div>
              {isMulti && picked === null && (
                <button className="btn" disabled={!Array.isArray(sel) || !sel.length} onClick={() => answer(sel)}>Проверить</button>
              )}
            </>
          )}
          {showNotes && (
            <details className="study-notes">
              <summary><Icon name="book" size={16} />{tr('Заглянуть в конспект')}</summary>
              {cards ? cards.map(card => <p key={card.h}><b>{card.h}</b> {card.p}</p>)
                : lessonPoints(lesson).map((point, i) => <p key={i} translate="no">{point}</p>)}
            </details>
          )}
          {help && picked === null && (
            <HintLadder key={step} guest={guest} q={q} topic={lesson.title} rung={help.rung} canReveal={canReveal}
              tried={help.tried.map((t) => (isInput ? String(t) : translateText(q.options[t])))}
              onMore={() => setHelp({ ...help, rung: Math.min(MAX_RUNG, help.rung + 1) })}
              onReveal={() => setPicked(help.tried[help.tried.length - 1])} />
          )}
          {picked !== null && (
            <div ref={fb} className={`feedback ${isCorrect(picked) ? 'right' : 'wrong'} ${!isCorrect(picked) && pickedMiss(q, picked, isMulti, isInput, isMap) ? 'long' : ''}`}>
              {(() => {
                const ok = isCorrect(picked)
                const r = reaction({ ok, n: step, combo, run, xp: repeat ? XP_PER_ANSWER / 2 : XP_PER_ANSWER })
                const solved = ok && !!help // ответ найден после подсказки: хвалим за попытку, XP не начисляем
                const head = solved ? tr('Получилось!') : !ok ? tr(r.word) : r.combo ? `Комбо ×${r.combo}! +${r.xp} XP` : `${tr(r.word)} +${r.xp} XP`
                const note = solved ? 'Ответ найден с подсказкой. Этот вопрос вернётся на повторение.' : r.note
                return (
                  <div className="fb-head"><Mascot mood={solved ? 'proud' : r.mood} size={52} /><div><b>{head}</b>{note && <small className="fb-note">{tr(note)}</small>}</div></div>
                )
              })()}
              {!isCorrect(picked) && !isInput && !isMap && !isShow && !isTask && (
                <p className="fb-pick">Вы выбрали <b>{isMulti ? picked.map((x) => q.options[x]).join(', ') : q.options[picked]}</b> · верно <b>{isMulti ? q.answer.map((x) => q.options[x]).join(', ') : q.options[q.answer]}</b></p>
              )}
              {!isCorrect(picked) && pickedMiss(q, picked, isMulti, isInput, isMap) && (
                <p className="fb-miss"><b>Почему не так.</b> {pickedMiss(q, picked, isMulti, isInput, isMap)}</p>
              )}
              <p>{!isCorrect(picked) && pickedMiss(q, picked, isMulti, isInput, isMap) ? <b>Как правильно. </b> : null}{q.why}</p>

              <button ref={nextBtn} className="btn dark" onClick={next}>
                {step === qs.length - 1 ? tr('Завершить') : tr('Дальше')}
              </button>
            </div>
          )}
        </div>
      )}

      {step === qs.length && fixOpen && (
        <FixRound items={wrong.filter(fixable)} sound={sound} onDone={(k) => { setFixed(k); setFixOpen(false) }} />
      )}
      {step === qs.length && !fixOpen && (
        <div className="pop center result">
          {stars === 3 && <Confetti count={lesson.proChallenge ? 80 : 48} duration={lesson.proChallenge ? 3600 : 2800} />}
          <Mascot mood={resultLine(stars, score, qs.length).mood} size={112} />
          <div className="pips big" aria-label={`${stars} из 3`}>
            {[0, 1, 2].map((i) => (
              <i key={i} className={i < stars ? 'on' : ''} style={{ animationDelay: `${i * 0.15}s` }} />
            ))}
          </div>
          <h1>{stars >= 2 ? <Sparkles>{`${score} из ${qs.length}`}</Sparkles> : `${score} из ${qs.length}`}</h1>
          <p className="xp">+<CountUp to={earned?.xp ?? calcXp(score)} /> XP</p>
          {guest && <small>{tr('Прогресс сохранён в этом браузере')}</small>}
          {ladders > 0 && (
            <div className="self-score">
              <span><b>{score}</b><small>{tr('Без подсказок')}</small></span>
              <span><b>{helped}</b><small>{tr('С подсказкой')}</small></span>
              <span><b>{Math.max(0, wrong.length - helped)}</b><small>{tr('С разбором')}</small></span>
            </div>
          )}
          <p className="text">
            <b className="res-head">{tr(resultLine(stars, score, qs.length).head)}</b>{' '}
            {score === qs.length
              ? (earned?.repeat ? 'Бонус +10 XP.' : 'Бонус +20 XP.')
              : tr(resultLine(stars, score, qs.length).note)}
            {(earned ? earned.repeat : repeat) && ' Повторное прохождение даёт половину XP.'}
          </p>
          {wrong.length > 0 && (
            <div className="mistakes">
              {fixed !== null && <p className="fix-done"><Icon name="check" size={16} /> {`Исправлено ошибок: ${fixed} из ${wrong.filter(fixable).length}`}</p>}
              {fixed === null && wrong.some(fixable) && (
                <button type="button" className="btn ghost" onClick={() => setFixOpen(true)}>{`Исправить ошибки (${wrong.filter(fixable).length})`}</button>
              )}
              <details>
                <summary>{`Разбор ошибок (${wrong.length})`}</summary>
                <ul>
                  {wrong.slice(0, 10).map((w, i) => (
                    <li key={i}>
                      <b>{w.q}</b>
                      <span>{`Ваш ответ: ${String(w.picked)}`}</span>
                      {w.type !== 'map' && w.type !== 'mapid' && <span>{`Верно: ${Array.isArray(w.options) && typeof w.answer === 'number' ? w.options[w.answer] : Array.isArray(w.answer) ? w.answer.map((x) => w.options[x]).join(', ') : String(w.answer)}`}</span>}
                      {w.miss?.[w.picked] && <em>{w.miss[w.picked]}</em>}
                      {w.why && <small>{w.why}</small>}
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          )}
          {!guest && !lesson.test && !lesson.review && !lesson.srsReview && !lesson.proChallenge && lesson.text && (
            <button type="button" className="res-explain" onClick={() => setExplainOpen(true)}>
              <Mascot mood="wave" size={44} anim={false} />
              <span><b>{tr('Объясни Гасу')}</b><small>{tr('Расскажи тему своими словами — так она запомнится надолго')}</small></span>
              <Icon name="chevron" size={18} />
            </button>
          )}
          {explainOpen && <ExplainGas lesson={lesson} onClose={() => setExplainOpen(false)} />}
          {(() => {
            const nx = getNext?.()
            return nx ? (
              <>
                <button className="btn" onClick={nx.go}>{tr('Дальше')}: {nx.title}</button>
                <button className="btn ghost" onClick={onExit}>{tr('К пути')}</button>
              </>
            ) : <button className="btn" onClick={onExit}>Готово</button>
          })()}
        </div>
      )}
      {confirmExit && (
        <Sheet onClose={() => setConfirmExit(false)}>
          {(close) => (
            <div className="exit-sheet">
              <Mascot mood="think" size={104} />
              <h2>Выйти из урока?</h2>
              <p>Прогресс этого урока не сохранится.</p>
              <button className="btn" onClick={close}>Остаться</button>
              <button className="btn ghost danger" onClick={onExit}>Выйти</button>
            </div>
          )}
        </Sheet>
      )}
    </section>
  )
}
