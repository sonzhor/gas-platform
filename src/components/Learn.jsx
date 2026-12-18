import { useState, useEffect, useRef, useMemo } from 'react'
import { buildProgram, reviewDue, srsLesson, moduleChallenge } from '../data/program'
import { formatHearts, formatWait, heartsFullIn, lastDays, liveStreak, xpFor } from '../lib/store'
import { tr } from '../lib/i18n'
import { Mascot } from './Mascot'
import { greeting } from '../lib/gas'
import { Icon, Tile } from './Icon'
import { Inf, ProgressBar, Sheet } from './ui'
import { WORLD_OF } from './World'
import CoachPlan from './CoachPlan'

const starsOf = (c) => (c?.score === c?.total ? 3 : c?.score >= (c?.total ?? 1) * 0.6 ? 2 : c?.score > 0 ? 1 : 0)
const KIND = { read: ['bulb', 'Конспект'], lesson: ['star', 'Урок'], test: ['trophy', 'Проверка'] }

// Окошко под узлом: название урока и кнопка «НАЧАТЬ: +N XP»
function LessonPop({ n, idx, color, onStart }) {
  const ref = useRef(null)
  const q = n.lesson.questions?.length || 0
  const full = xpFor(q, q)
  const xp = n.done ? Math.round(full / 2) : full
  useEffect(() => {
    const el = ref.current
    if (!el) return
    // Даём кадру отрисоваться, затем мягко центрируем плашку в видимой зоне
    const t = requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
    })
    return () => cancelAnimationFrame(t)
  }, [])
  return (
    <div className="lp-pop" ref={ref} role="dialog" style={{ '--c': color, '--i': idx }}>
      <b>{n.kind === 'read' ? tr('Конспект') : n.lesson.title}</b>
      <button type="button" className="lp-go" onClick={onStart}>
        {tr(n.done ? 'ПОВТОРИТЬ' : 'НАЧАТЬ')}{q > 0 && `: +${xp} XP`}
      </button>
    </div>
  )
}

function PathNode({ n, color, current, idx, num, world, last, onOpen }) {
  const [icon] = KIND[n.kind]
  const state = n.done ? 'done' : n.locked ? 'lock' : current ? 'cur' : 'open'
  const offset = idx % 2 === 0 ? 'a' : 'b'
  return (
    <div className={`jp-node ${state} ${offset}`} style={{ '--c': color, '--i': idx }}>
      {world && !last && <span className="w-steps" aria-hidden="true"><i /><i /><i /></span>}
      {world && current && <span className="w-gas" aria-hidden="true"><Mascot mood="wave" size={64} /></span>}
      <button
        type="button"
        className="jp-hit"
        onClick={onOpen}
        aria-label={n.lesson.title}
        aria-disabled={n.locked && !current}
      >
        <span className="jp-ring" aria-hidden>
          <span className={`jp-disc ${n.kind}`}>
            {n.done ? <Icon name="check" size={26} strokeWidth={2.8} />
              : n.locked ? <Icon name="lock" size={20} />
              : world && n.kind === 'lesson' && !current ? <b className="w-num">{num}</b>
              : <Icon name={icon} size={26} strokeWidth={2.2} fill={n.kind === 'lesson' ? 'currentColor' : 'none'} />}
          </span>
        </span>
        {current && <span className="jp-pill">Сейчас</span>}
        {n.done && (
          <span className="jp-stars" aria-label={`${starsOf(n.rec)} из 3`}>
            {[0, 1, 2].map((s) => <i key={s} className={s < starsOf(n.rec) ? 'on' : ''} />)}
          </span>
        )}
      </button>
      <div className="jp-cap">
        <b>{n.kind === 'read' ? tr('Конспект') : n.lesson.title}</b>
        {n.locked && n.need ? <small>{`${tr('ещё')} ${n.need}`}</small> : null}
      </div>
    </div>
  )
}

export default function Learn({ uid, onSignIn, state, hearts, openLesson, openPro, notify, onFullCourse }) {
  const [streakOpen, setStreakOpen] = useState(false)
  const [chal, setChal] = useState(null)
  const program = useMemo(() => buildProgram(state), [state])
  // При возврате из урока восстановим тему, строку поиска и фильтр.
  const storageKey = 'gas-learn-' + uid
  const [saved] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(storageKey)) } catch { return null }
  })
  const [query, setQuery] = useState(saved?.query ?? '')
  const [savedOnly, setSavedOnly] = useState(!!saved?.savedOnly)
  const search = query.trim().toLowerCase().replaceAll('ё', 'е')
  const filtering = savedOnly || search.length > 0
  const results = filtering ? program.modules.flatMap(m => m.chapters.flatMap(c => c.nodes
    .filter(n => {
      if (savedOnly && !state.bookmarks.includes(n.id)) return false
      return [n.lesson.title, c.title, m.title].some(s =>
        [s, tr(s)].some(t => t.toLowerCase().replaceAll('ё','е').includes(search)))
    })
    .map(n => ({ m, c, n })))) : []
  const { next, totals, stages } = program
  const [view, setView] = useState(saved?.view ?? (next?.module.id ? 'path' : 'list'))
  const [modId, setModId] = useState(saved?.modId ?? next?.module.id ?? null)
  useEffect(() => {
    try { sessionStorage.setItem(storageKey, JSON.stringify({ view, modId, query, savedOnly })) } catch { /* приватный режим */ }
  }, [storageKey, view, modId, query, savedOnly])
  const curRef = useRef(null)
  const pct = totals.nodes ? Math.round((totals.done / totals.nodes) * 100) : 0

  useEffect(() => {
    if (!next?.module.id) return
    setModId((prev) => {
      const cur = program.modules.find((x) => x.id === prev)
      if (prev && cur && !cur.done && !cur.locked) return prev
      return next.module.id
    })
  }, [next?.module.id, program.modules])

  useEffect(() => {
    if (view === 'path' && next?.module.id === modId && next.module.doneN > 0) {
      const frame = requestAnimationFrame(() => {
        if (curRef.current?.getBoundingClientRect().top > innerHeight - 140)
          curRef.current.scrollIntoView({ behavior: 'instant', block: 'center' })
      })
      return () => cancelAnimationFrame(frame)
    }
  }, [view, modId])

  const activeMod = useMemo(() => {
    for (const st of stages) {
      const m = st.modules.find((x) => x.id === modId)
      if (m) return { m, st }
    }
    return null
  }, [stages, modId])

  const [pop, setPop] = useState(null)
  useEffect(() => setPop(null), [modId, view])
  useEffect(() => {
    if (!pop) return
    const off = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !e.target.closest?.('.lp-pop,.jp-hit')) setPop(null) }
    document.addEventListener('pointerdown', off); document.addEventListener('keydown', off)
    return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', off) }
  }, [pop])

  const tap = (m, n) => {
    if (m.proLock) return openPro()
    if (m.locked && !m.proLock) return setChal(m)
    if (n.locked) return notify(n.kind === 'test' ? tr(`Проверка откроется после ещё ${n.need} ур.`) : tr('Шаг пока закрыт'))
    navigator.vibrate?.(6)
    setPop((p) => (p === n.id ? null : n.id))
  }

  const openMod = (m) => {
    if (m.proLock) return openPro()
    if (m.locked && !m.proLock) return setChal(m)
    setModId(m.id)
    setView('path')
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="learn">
      <header className="page-head learn-head">
        <div>
          <h1>{tr('Путь')}</h1>
        </div>
        <div className="path-stats">
          {onSignIn && <button type="button" className="sc sign-in" onClick={onSignIn}>{tr('Войти')}</button>}
          <button type="button" className="sc" style={{ '--c': liveStreak(state) ? '#f97316' : 'var(--muted)' }} onClick={() => setStreakOpen(true)} aria-label={`${tr('Серия')}: ${liveStreak(state)}`}>
            <Icon name="flame" size={20} fill="currentColor" />
            <b>{liveStreak(state)}</b>
          </button>
          <button type="button" className="sc" style={{ '--c': '#ef4444' }} onClick={openPro} aria-label={`Сердца: ${formatHearts(hearts ?? 0)}`} title={hearts !== Infinity && heartsFullIn(state) > 0 ? `${tr('Полный запас через')} ${formatWait(heartsFullIn(state))}` : undefined}>
            <Icon name="heart" size={20} fill="currentColor" />
            <b>{hearts === Infinity ? <Inf size={20} /> : formatHearts(hearts ?? 0)}</b>
          </button>
        </div>
      </header>

      {(() => {
        const g = greeting({ hour: new Date().getHours(), streak: liveStreak(state), doneToday: state.lastDay === lastDays(1)[0].date })
        const review = reviewDue(state)
        return (
          <section className="hero2" style={{ '--c': next?.module.color || 'var(--green)' }}>
            <div className="hero2-say">
              <Mascot mood={g.mood} size={56} anim />
              <div>
                <b>{tr(g.head)}</b>
                <small>{tr(g.note)}</small>
              </div>
            </div>
            <div className="hero2-prog" title={`${totals.done} / ${totals.nodes}`}>
              <ProgressBar value={pct} max={100} />
              <small>{totals.done} {tr('из')} {totals.nodes} {tr('уроков')}</small>
            </div>
            {next && (
              <button
                type="button"
                className="hero2-go"
                onClick={() => {
                  if (next.module.proLock) return openPro()
                  openLesson(next.node.lesson)
                }}
              >
                <span className="hero2-go-ico"><Icon name={next.module.icon} size={24} /></span>
                <span className="hero2-go-t">
                  <small>{tr(totals.done ? 'Продолжить' : 'Начать')} · {next.node.min} {tr('мин')}</small>
                  <b>{next.node.kind === 'read' ? tr(next.chapter.title) : tr(next.node.lesson.title)}</b>
                  <em>{next.module.title}</em>
                </span>
                <span className="hero2-go-arr"><Icon name="chevron" size={20} /></span>
              </button>
            )}
            {review > 0 && (
              <button type="button" className="hero2-rev" onClick={() => { const l = srsLesson(state); if (l) openLesson(l) }}>
                <Icon name="repeat" size={18} />
                <b>{tr('Повторение')}</b>
                <em>{review}</em>
              </button>
            )}
          </section>
        )
      })()}
      <CoachPlan state={state} program={program} openLesson={openLesson} />

      <div className={`jp-tabs ${view === 'list' ? 'second' : ''}`} role="tablist">
        <button type="button" role="tab" aria-selected={view === 'path'} className={view === 'path' ? 'on' : ''} onClick={() => setView('path')} disabled={!modId}>
          <Icon name="map" size={16} />{tr('Путь')}
        </button>
        <button type="button" role="tab" aria-selected={view === 'list'} className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}>
          <Icon name="list" size={16} />{tr('Темы')}
        </button>
      </div>

      {view === 'list' && (
        <div className="jp-list">
          <div className="topic-tools">
            <label>
              <Icon name="search" size={18} />
              <input type="search" value={query} aria-label={tr('Поиск по урокам')} placeholder={tr('Поиск по урокам')} onChange={e => setQuery(e.target.value)} />
            </label>
            <button type="button" aria-label={tr('Закладки')} aria-pressed={savedOnly} onClick={() => setSavedOnly(!savedOnly)}>
              <Icon name={savedOnly ? 'saved' : 'bookmark'} size={18} />{state.bookmarks.length}
            </button>
          </div>
          {filtering ? (
            <section className="jp-stage">
              <div className="jp-st" role="status">
                <b>{tr(savedOnly ? 'Закладки' : 'Найдено')} · {results.length}</b>
                {!results.length && <small>{tr(savedOnly && !search ? 'Добавляйте уроки в закладки на экране теории.' : 'Попробуйте другое название.')}</small>}
              </div>
              {results.map(({m, c, n}) => (
                <button key={n.id} type="button" className="jp-mc" style={{ '--c': m.color }}
                  onClick={() => {
                    if (m.proLock || m.locked) return openMod(m)
                    if (!c.open || n.locked) return notify(tr('Сначала завершите предыдущие шаги'))
                    openLesson(n.lesson)
                  }}>
                  <Tile name={n.done ? 'check' : KIND[n.kind][0]} color={m.color} size={40} />
                  <span className="jp-mc-t">
                    <b>{n.kind === 'read' ? tr(c.title) : tr(n.lesson.title)}</b>
                    <small>{tr(KIND[n.kind][1])} · {tr(m.title)} · {n.min} {tr('мин')}</small>
                  </span>
                  <Icon name={m.proLock ? 'crown' : m.locked || !c.open || n.locked ? 'lock' : 'chevron'} size={16} />
                </button>
              ))}
            </section>
          ) : stages.map((st) => (
            <section key={st.id} className="jp-stage">
              <div className="jp-st">
                <div className="jp-st-t">
                  <b>{st.title}</b>
                  <small>{st.blurb}</small>
                </div>
                <em className="jp-st-n">{st.modules.filter((x) => x.done).length}/{st.modules.length}</em>
              </div>
              {st.modules.map((m) => {
                const isCurrent = m.id === (next?.module?.id)
                const isDone = m.done
                const isLocked = m.locked
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`jp-mc ${isLocked ? 'lock' : ''} ${isDone ? 'done' : ''} ${isCurrent ? 'cur' : ''}`}
                    style={{ '--c': m.color }}
                    onClick={() => openMod(m)}
                  >
                    <Tile name={m.proLock ? 'crown' : isDone ? 'check' : m.icon} color={m.color} size={44} />
                    <span className="jp-mc-t">
                      <b>{m.title}</b>
                      <small>
                        {m.proLock ? 'Pro'
                          : m.mode === 'mastered' ? tr('Проверка')
                          : `${m.doneN || 0} / ${m.total || m.lessonCount || 0}`}
                      </small>
                      {!isLocked && !m.proLock && (m.total > 0) && (m.doneN > 0) && (
                        <span className="jp-mc-bar"><i style={{ width: `${Math.round(((m.doneN || 0) / m.total) * 100)}%` }} /></span>
                      )}
                    </span>
                    {isCurrent && <em className="jp-tag cur-tag">{tr('Сейчас')}</em>}
                    {isLocked && !m.proLock && <Icon name="lock" size={16} />}
                    {!isLocked && !m.proLock && <Icon name="chevron" size={16} />}
                  </button>
                )
              })}
            </section>
          ))}
        </div>
      )}

      {view === 'path' && activeMod && (() => {
        const { m, st } = activeMod
        let nodeIdx = 0, lessonNum = 0
        const world = WORLD_OF[m.id] ?? 'forest'
        return (
          <div className="jp-path">
            <div className="jp-path-head" style={{ '--c': m.color }}>
              <button type="button" className="jp-back" onClick={() => setView('list')} aria-label="К темам">
                <Icon name="back" size={18} />
              </button>
              <div>
                <b>{m.title}</b>
                <small>{st.title}{(m.total || m.lessonCount) ? ` · ${m.doneN || 0} / ${m.total || m.lessonCount}` : ''}</small>
                {m.total > 0 && <span className="jp-path-bar"><i style={{ width: `${Math.round(((m.doneN || 0) / m.total) * 100)}%` }} /></span>}
              </div>
              <Tile name={m.icon} color={m.color} size={44} />
            </div>
            <div className="world" data-world={world}>
            <div className="jp-track">
              {(m.chapters || []).map((c, ci) => {
                if (!c.open && !m.done) return null
                return (
                  <section key={c.id} className="jp-chap-block">
                    <div className="jp-chap-label" style={{ '--c': m.color }}>
                      <b>{c.title}</b>
                    </div>
                    {c.nodes.map((n, ni) => {
                      const i = nodeIdx++
                      const isCur = next?.node?.id === n.id
                      const num = n.kind === 'lesson' ? ++lessonNum : null
                      return (
                        <div key={n.id} ref={isCur ? curRef : undefined}>
                          <PathNode
                            n={n}
                            color={m.color}
                            current={isCur}
                            idx={i}
                            num={num}
                            last={ni === c.nodes.length - 1}
                            world={world}
                            onOpen={() => tap(m, n)}
                          />
                          {pop === n.id && <LessonPop n={n} idx={i} color={m.color} onStart={() => { setPop(null); openLesson(n.lesson) }} />}
                        </div>
                      )
                    })}
                    {c.id.startsWith('mastered-') && (
                      <div className="jp-mastered" style={{ "--c": m.color }}>
                        <b>{tr('Вы уже хорошо знаете эту тему')}</b>
                        <small>{tr('Одна проверка заменяет все уроки модуля. Хотите пройти уроки всё равно?')}</small>
                        <button type="button" onClick={() => onFullCourse?.(m.id)}>{tr('Пройти все уроки')}</button>
                      </div>
                    )}
                  </section>
                )
              })}
            </div>
            </div>
          </div>
        )
      })()}
      {chal && (
        <Sheet onClose={() => setChal(null)}>
          {(close) => (
            <div className="chal-sheet">
              <Tile name="trophy" color={chal.color} size={68} />
              <h2>{tr('Испытание')}: {chal.title}</h2>
              <p>{tr('Не хотите идти по порядку? Пройдите короткое испытание — и модуль откроется сразу. Или завершите предыдущие модули, и он откроется сам.')}</p>
              <div className="chal-meta"><span>{tr('10 вопросов')}</span><span>{tr('проходной балл — 7')}</span></div>
              <button type="button" className="btn" onClick={() => { close(); openLesson(moduleChallenge(chal)) }}>{tr('Пройти испытание')}</button>
              <button type="button" className="btn ghost" onClick={close}>{tr('Позже')}</button>
            </div>
          )}
        </Sheet>
      )}
      {streakOpen && (
        <Sheet onClose={() => setStreakOpen(false)}>
          {(close) => {
            const week = lastDays(7), todayKey = week[6].date
            return (
              <div className="streak-sheet">
                <div className="streak-big"><Icon name="flame" size={48} fill="currentColor" /><b>{liveStreak(state)}</b><span>{tr('дн. подряд')}</span></div>
                <p className="streak-best">{tr('Цель на сегодня')} · {state.activity?.[todayKey] ?? 0} / {state.profile.goal} XP</p>
                <ProgressBar value={state.activity?.[todayKey] ?? 0} max={state.profile.goal} />
                <p className="streak-best">{tr('Лучшая серия')}: {state.bestStreak} {tr('дн.')}</p>
                <div className="streak-week">
                  {week.map((d) => {
                    const on = (state.activity?.[d.date] ?? 0) > 0
                    return <div key={d.date} className={on ? 'on' : ''}><i>{on && <Icon name="check" size={14} />}</i><small>{d.label}</small></div>
                  })}
                </div>
                <p className="streak-hint">{state.lastDay === todayKey ? tr('Сегодня серия уже засчитана') : tr('Позанимайтесь сегодня, чтобы продлить серию')}</p>
                <button type="button" className="btn ghost" onClick={close}>{tr('Закрыть')}</button>
              </div>
            )
          }}
        </Sheet>
      )}
    </div>
  )
}
