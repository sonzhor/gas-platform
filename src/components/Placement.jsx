import { useEffect, useMemo, useState, useCallback } from 'react'
import { tr, optLetter } from '../lib/i18n'
import { SKILLS, expectedTotal, nextStep, skillById } from '../data/placement'
import { GOALS, GRADE_OPTIONS, INTERESTS, SELF, TIME, goalName, planStages, modeLabel, skillOrder, LEVEL_META, STATUS_LABEL } from '../lib/plan'
import { Icon, Tile } from './Icon'
import { play } from '../lib/sound'
import { Mascot } from './Mascot'
import { Sparkles } from './Fx'
import { moduleById } from '../data/program'
import { LangPick } from './LangPick'

const SURVEY = [
  { id: 'goal', title: 'Зачем география?', hint: 'От цели зависит порядок и глубина тем.' },
  { id: 'grade', title: 'Кто вы?', hint: 'Поднимем темы вашей школьной программы.' },
  { id: 'minutes', title: 'Сколько минут в день?', hint: 'Считаем срок и цель XP.' },
  { id: 'interests', title: 'Что интереснее?', hint: 'Можно несколько — поставим раньше.', multi: true },
  { id: 'self', title: 'Как оцениваете знания?', hint: 'Тест уточнит уровень.' },
]

// Загрузка программы: после теста и после пропуска — разные тексты и длительность, без резких скачков
// «Кто вы?»: привычный список ролей; у школьника ниже раскрывается выбор класса
const SCHOOL = 'school'
const CLASSES = GRADE_OPTIONS.filter((g) => /^\d+$/.test(g))
const ROLES = [[SCHOOL, 'Школьник', '5–11 класс', 'book'], ['Студент', 'Студент', 'Колледж или вуз', 'grad'], ['Взрослый', 'Взрослый', 'Учусь для себя', 'user']]
function WhoPicker({ value, onPick }) {
  const school = value === SCHOOL || CLASSES.includes(value)
  return (
    <div className="options pl-opts">
      {ROLES.map(([id, title, sub, icon]) => {
        const on = id === SCHOOL ? school : value === id
        return (
          <button key={id} type="button" className={`option ${on ? 'picked' : ''}`} onClick={() => !(id === SCHOOL && school) && onPick(id)} aria-pressed={on}>
            <span className="pl-ico"><Icon name={icon} size={18} /></span>
            <span className="pl-opt"><b>{tr(title)}</b><small>{tr(sub)}</small></span>
          </button>
        )
      })}
      {school && (
        <div className="pl-class anim-in">
          <small>{tr('В каком классе?')}</small>
          <div className="pl-classes" role="radiogroup">
            {CLASSES.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={value === c} className={`pl-cls ${value === c ? 'picked' : ''}`} onClick={() => onPick(c)}>{c}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Подготовка программы после теста ──
// Этапы — это реальные шаги расчёта плана (lib/plan.js → planStages): экран показывает результат этапа в тот момент, когда он получен.
// Сам расчёт занимает миллисекунды, поэтому после каждого этапа есть короткая пауза — чтобы успеть прочитать результат.
const STAGES = [
  { id: 'read', icon: 'target', color: '#0ea5e9', title: 'Анализ результатов теста', skippedTitle: 'Чтение анкеты' },
  { id: 'level', icon: 'chart', color: '#8b5cf6', title: 'Определение уровня знаний' },
  { id: 'topics', icon: 'map', color: '#16a34a', title: 'Подбор подходящих тем' },
  { id: 'plan', icon: 'calendar', color: '#f59e0b', title: 'Формирование персонального плана' },
  { id: 'program', icon: 'book', color: '#ec4899', title: 'Подготовка учебной программы' },
]
const RING = { r: 56, gap: 0.02 }
const seg = 1 / STAGES.length - RING.gap
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const nextFrames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))

const LEVEL_STAGE = { unknown: 'Уточним по ходу занятий', beginner: 'Начальный уровень', intermediate: 'Средний уровень', advanced: 'Продвинутый уровень' }

// Строка с реальным результатом этапа (без склонений: «подпись: число»)
function resultLine(id, r, skipped) {
  if (!r) return ''
  if (id === 'read') return skipped ? tr('Цель и интересы учтены') : `${tr('Ответов')}: ${r.answers} · ${tr('верных')}: ${r.right}`
  if (id === 'level') return tr(LEVEL_STAGE[r.level] ?? LEVEL_STAGE.unknown)
  if (id === 'topics') return `${tr('Полный курс')}: ${r.full} · ${tr('ускоренно')}: ${r.fast} · ${tr('проверка')}: ${r.mastered}`
  if (id === 'plan') return `${tr('Начнём с')}: ${moduleById(r.first)?.title ?? ''}`
  return `${tr('Уроков')}: ${r.lessons} · ${tr('дней')}: ${r.days}`
}

export function PlanBuilder({ survey, answers, opts, skipped, onReady, onDone, onSkip }) {
  const [attempt, setAttempt] = useState(0)
  const [cursor, setCursor] = useState(0)   // этап, который показан сейчас
  const [done, setDone] = useState(0)       // сколько этапов реально завершено
  const [infos, setInfos] = useState([])
  const [error, setError] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const reduce = useMemo(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const finished = done === STAGES.length && !error

  useEffect(() => {
    let live = true
    setCursor(0); setDone(0); setInfos([]); setError(false); setLeaving(false)
    ;(async () => {
      try {
        const { stages, result } = planStages(survey, answers, opts)
        const got = []
        for (let i = 0; i < stages.length; i++) {
          setCursor(i)
          await nextFrames()
          if (!live) return
          const t0 = performance.now()
          got.push(stages[i].run()) // настоящая работа этапа
          setInfos([...got]); setDone(i + 1)
          await wait(Math.max(0, (reduce ? 160 : 640) - (performance.now() - t0)))
          if (!live) return
        }
        onReady(result())
        await wait(reduce ? 300 : 1100)
        if (!live) return
        setLeaving(true)
        await wait(reduce ? 80 : 420)
        if (live) onDone()
      } catch (e) {
        console.error('Не удалось собрать план', e)
        if (live) setError(true)
      }
    })()
    return () => { live = false }
  }, [attempt])

  const st = STAGES[cursor]
  const mood = error ? 'oops' : 'happy'
  const title = error ? 'Не удалось подготовить программу' : finished ? 'Программа готова' : cursor === 0 && skipped ? st.skippedTitle : st.title
  const caption = error ? 'Ответы теста сохранены. Попробуйте ещё раз.' : finished ? 'Переходим к вашему плану' : null

  const frac = error ? 0 : finished ? 1 : (done + 0.55) / STAGES.length
  const last = done > 0 ? resultLine(STAGES[done - 1].id, infos[done - 1], skipped) : ''
  const sub = caption ? tr(caption) : last || `${tr('Шаг')} ${cursor + 1} ${tr('из')} ${STAGES.length}`

  return (
    <div className={`pb ${leaving ? 'leaving' : ''} ${finished ? 'finished' : ''} ${error ? 'failed' : ''}`} role="status" aria-live="polite">
      <div className="pb-hero" style={{ '--c': error ? '#ef4444' : st.color }}>
        <svg className="pb-orbit" viewBox="0 0 100 100" aria-hidden>
          <circle className="o-ring" cx="50" cy="50" r="49" />
          <circle className="o-dot" cx="50" cy="1" r="1.7" />
        </svg>
        <svg className="pb-ring" viewBox="0 0 140 140" aria-hidden>
          <g transform="rotate(-90 70 70)">
            <circle className="trk" cx="70" cy="70" r="64" />
            <circle className="fil" cx="70" cy="70" r="64" pathLength="1" strokeDasharray={`${frac} 1`} />
          </g>
        </svg>
        <span key={done} className="pb-gas"><Mascot mood={mood} size={92} /></span>
        {finished && <span className="pb-ok"><Icon name="check" size={16} /></span>}
      </div>

      <div className="pb-head">
        <h1 key={title} className="pb-h">{tr(title)}</h1>
        <p key={`${done}-${error}-${finished}`} className="pb-cap">{sub}</p>
      </div>

      {error ? (
        <div className="pb-err">
          <button type="button" className="btn" onClick={() => setAttempt((a) => a + 1)}>{tr('Повторить')}</button>
          {onSkip && <button type="button" className="btn ghost" onClick={onSkip}>{tr('Пропустить тест')}</button>}
        </div>
      ) : (
        <ol className="pb-steps" aria-hidden="true">
          {STAGES.map((x, i) => {
            const state = i < done ? 'done' : i === cursor ? 'active' : 'idle'
            return (
              <li key={x.id} className={`pb-dot ${state}`} style={{ '--c': x.color }}>
                <span>{state === 'done' ? <Icon name="check" size={16} /> : <Icon name={x.icon} size={16} />}</span>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}


export default function Placement({ onDone, onCancel = null, seed = 0, practiceN = 0 }) {
  const retake = !!onCancel
  const [phase, setPhase] = useState('intro')
  const [si, setSi] = useState(0)
  const [survey, setSurvey] = useState({ goal: null, grade: null, minutes: null, interests: [], self: null })
  const [answers, setAnswers] = useState([])
  const [plan, setPlan] = useState(null)
  const [job, setJob] = useState(null) // что собирать: анкета, ответы теста, параметры
  const [resultReady, setResultReady] = useState(0)
  const [picked, setPicked] = useState(null)
  const [skipped, setSkipped] = useState(false)

  const order = useMemo(() => skillOrder(survey), [phase === 'test'])
  const step = phase === 'test' ? nextStep(answers, order, seed) : null
  const total = expectedTotal(order)

  const build = useCallback((sv, list) => {
    setJob({ sv, list, opts: { practiceN, revision: seed } })
    setPhase('analysis')
  }, [])

  const skip = () => {
    const sv = { goal: 'school', grade: '', minutes: 20, interests: [], self: 2 }
    setSurvey(sv)
    setSkipped(true)
    build(sv, [])
  }

  // Pure diagnostic: no right/wrong feedback, just collect answers
  const answer = (i) => {
    if (!step || picked !== null) return
    // Use sentinel for "don't know" so we can highlight the button
    setPicked(i === null ? 'idk' : i)
    play('click', true)
    const ok = i !== null && i === step.q.answer
    const list = [...answers, { skill: step.skill, key: step.key, level: step.level, ok, idk: i === null }]
    // Brief pause so selection feels intentional, then advance
    setTimeout(() => {
      setAnswers(list)
      setPicked(null)
      if (!nextStep(list, order, seed)) {
        build(survey, list)
      }
    }, 280)
  }

  // Result reveal stagger
  useEffect(() => {
    if (phase !== 'result') return
    setResultReady(0)
    const timers = [1, 2, 3, 4].map((n) => setTimeout(() => setResultReady(n), n * 220))
    return () => timers.forEach(clearTimeout)
  }, [phase])

  /* ── INTRO ── */
  if (phase === 'intro') {
    return (
      <div className="app auth pl-intro">
        {!retake && <LangPick className="corner-l" />}
        <div className="pl-hero"><Mascot mood="wave" size={150} /></div>
        <h1>{retake ? 'Диагностика заново' : 'Определим ваш уровень'}</h1>
        <p className="text">{retake ? 'Вопросы будут другими. Пройденные уроки сохранятся.' : 'Несколько вопросов о вас и по три коротких вопроса на каждую из 8 тем. Около 4 минут, закончить можно в любой момент.'}</p>
        <button className="btn" onClick={() => setPhase('survey')}>Начать</button>
        {retake ? <button className="link" onClick={onCancel}>Отмена</button> : <button className="link" onClick={skip}>Пропустить</button>}
      </div>
    )
  }

  /* ── SURVEY ── */
  if (phase === 'survey') {
    const q = SURVEY[si]
    const v = survey[q.id]
    const set = (val) =>
      setSurvey((s) => ({
        ...s,
        [q.id]: q.multi
          ? s.interests.includes(val)
            ? s.interests.filter((x) => x !== val)
            : [...s.interests, val]
          : val,
      }))
    const ok = q.multi ? v.length > 0 : q.id === 'grade' ? !!v && v !== SCHOOL : v !== null
    const opts = {
      goal: GOALS.map((g) => [g.id, g.title, g.sub, g.icon]),
      grade: GRADE_OPTIONS.map((g) => [g, g]),
      minutes: TIME.map(([m, t, s]) => [m, t, s]),
      interests: INTERESTS.map(([id, t, icon]) => [id, t, null, icon]),
      self: SELF.map(([id, t, s]) => [id, t, s]),
    }[q.id]
    const on = (val) => (q.multi ? v.includes(val) : v === val)

    return (
      <div className="app focus pl-page">
        <div className="pl-top">
          <button
            className="icon"
            onClick={() => (si ? setSi(si - 1) : setPhase('intro'))}
            aria-label="Назад"
          >
            <Icon name="back" size={20} />
          </button>
          <div className="bar">
            <i style={{ width: `${((si + 1) / SURVEY.length) * 100}%`, animation: 'none' }} />
          </div>
          <small className="pl-count">{si + 1}/{SURVEY.length}</small>
        </div>
        <div key={si} className="pl-body anim-in">
          <h2>{q.title}</h2>
          <small className="pl-hint">{q.hint}</small>
          {q.id === 'grade' ? (
            <WhoPicker value={v} onPick={set} />
          ) : (
          <div className="options pl-opts">
            {opts.map(([val, label, sub, icon]) => (
              <button
                key={val}
                type="button"
                className={`option ${on(val) ? 'picked' : ''}`}
                onClick={() => set(val)}
                aria-pressed={on(val)}
              >
                {icon ? (
                  <span className="pl-ico">
                    <Icon name={icon} size={18} />
                  </span>
                ) : null}
                <span className="pl-opt">
                  <b>{label}</b>
                  {sub ? <small>{sub}</small> : null}
                </span>
              </button>
            ))}
          </div>
          )}
          <button
            className="btn"
            disabled={!ok}
            onClick={() => (si + 1 < SURVEY.length ? setSi(si + 1) : setPhase('test'))}
          >
            {si + 1 < SURVEY.length ? 'Дальше' : 'К тесту'}
          </button>
        </div>
      </div>
    )
  }

  /* ── TEST (no right/wrong feedback) ── */
  if (phase === 'test' && step) {
    const sk = skillById(step.skill)
    return (
      <div className="app focus pl-page">
        <div className="pl-top">
          <div className="bar">
            <i style={{ width: `${(answers.length / Math.max(total, 1)) * 100}%`, animation: 'none' }} />
          </div>
          <small className="pl-count">
            {Math.min(answers.length + 1, total)}/{total}
          </small>
        </div>
        <div key={answers.length} className="pl-body anim-in">
          <small className="kicker" style={{ '--c': sk.color }}>
            <Icon name={sk.icon} size={14} /> {sk.title}
          </small>
          <h2 className="question">{step.q.q}</h2>
          <div className="options">
            {step.q.options.map((o, i) => (
              <button
                key={i}
                type="button"
                className={`option ${picked === i ? 'picked' : ''}`}
                onClick={() => answer(i)}
                disabled={picked !== null}
              >
                <span>{optLetter(i)}</span>
                {o}
              </button>
            ))}
          </div>
          <button type="button" className={`pl-idk ${picked === 'idk' ? 'picked' : ''}`} onClick={() => answer(null)} disabled={picked !== null}>Не знаю</button>
          {answers.length >= 8 && picked === null && (
            <button type="button" className="link" onClick={() => build(survey, answers)}>
              Завершить сейчас
            </button>
          )}
        </div>
      </div>
    )
  }

  /* ── ANALYSIS ── */
  if (phase === 'analysis' && job) {
    return <PlanBuilder survey={job.sv} answers={job.list} opts={job.opts} skipped={skipped} onReady={setPlan} onDone={() => setPhase('result')} onSkip={skipped ? null : skip} />
  }

  if (!plan) return null

  /* ── RESULT ── */
  const { per, result, prog } = plan
  const s = result.summary
  const freeMods = prog.modules.filter((m) => !m.pro)
  const levelKey = result.startLevel || 'unknown'
  const levelMeta = LEVEL_META[levelKey] || LEVEL_META.unknown
  const asked = answers.length > 0
  const routeMods = freeMods.slice(0, 3)
  const sameWhy = routeMods.length > 1 && routeMods.every((m) => m.why?.[0] === routeMods[0].why?.[0]) // без тестa описания одинаковые — не повторяем

  const dur = s.days <= 14 ? `${s.days} ${tr('дн.')}` : `${s.weeks} ${tr('нед.')}`
  const stats = [
    s.lessons ? [s.lessons, 'уроков', 'book'] : [s.checks, 'проверок', 'target'],
    [dur, 'срок', 'calendar'],
    [result.plan.minutes, 'мин в день', 'timer'],
  ]
  const more = freeMods.length - routeMods.length

  return (
    <div className="app focus pl-result pr2">
      <div className={`pr-hero ${resultReady >= 1 ? 'show' : ''}`}>
        <Mascot mood="cheer" size={112} />
        <h1><Sparkles>{tr('Программа готова')}</Sparkles></h1>
        <span className="pr-badge" style={{ '--lc': levelMeta.color }}>
          {tr(skipped ? 'Начинаем с основ' : levelMeta.title)}
        </span>
        <p className="pr-desc">{tr(skipped ? 'Вы пропустили тест, поэтому все темы пройдём полностью. Результат уточнится по ходу уроков.' : levelMeta.desc)}</p>
      </div>

      {resultReady >= 2 && (
        <>
          <div className="pr-stats">
            {stats.map(([v, label, icon]) => (
              <div key={label} className="pr-stat">
                <Icon name={icon} size={18} />
                <b>{v}</b>
                <small>{tr(label)}</small>
              </div>
            ))}
          </div>
          {s.lessons > 0 && s.checks > 0 && <p className="pr-note">{`+ ${s.checks} ${tr('проверок вместо уроков')}`}</p>}
        </>
      )}

      {asked && resultReady >= 2 && (
        <section className="pr-card">
          <h2 className="pr-h">{tr('Ваши темы')}</h2>
          <div className="pr-skills">
            {SKILLS.map((k) => {
              const p = per[k.id]
              return (
                <div key={k.id} className={`pr-skill st-${p.status}`} style={{ '--c': k.color }}>
                  <Tile name={k.icon} color={k.color} size={36} />
                  <span className="pr-skill-t">
                    <b>{k.title}</b>
                    <small>{tr(STATUS_LABEL[p.status])}</small>
                  </span>
                  {p.n ? (
                    <span className="pr-dots" role="img" aria-label={`${p.right}/${p.n}`}>
                      {Array.from({ length: Math.min(p.n, 5) }, (_, i) => <i key={i} className={i < p.right ? 'on' : ''} />)}
                    </span>
                  ) : null}
                </div>
              )
            })}
          </div>
          <p className="pr-tip">{tr('Это ориентир, а не процент знаний: по каждой теме задавали не больше трёх вопросов.')}</p>
        </section>
      )}

      {resultReady >= 3 && (
        <section className="pr-card">
          <h2 className="pr-h">{tr('С чего начнём')}</h2>
          <ol className="pr-route">
            {routeMods.map((m, i) => (
              <li key={m.id} className="pr-stop" style={{ '--c': m.color }}>
                <Tile name={m.icon} color={m.color} size={36} />
                <span className="pr-stop-t">
                  <b>{m.title}</b>
                  {!sameWhy && m.why?.[0] ? <small>{m.why[0]}</small> : null}
                </span>
                {i === 0 && <em className="pr-first">{tr('Старт')}</em>}
              </li>
            ))}
          </ol>
          {more > 0 && <p className="pr-more">{`${tr('Ещё тем в программе')}: ${more}`}</p>}
        </section>
      )}

      {resultReady >= 4 && (
        <div className="pr-cta">
          <button
            type="button"
            className="btn pr-start"
            onClick={() => onDone(result, { xpGoal: result.plan.xpGoal, grade: survey.grade })}
          >
            {tr(retake ? 'Сохранить результат' : 'Начать обучение')}
          </button>
        </div>
      )}
    </div>
  )
}
