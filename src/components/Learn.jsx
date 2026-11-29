import { useState, useEffect, useRef, useMemo } from 'react'
import { buildProgram, reviewDue, srsLesson } from '../data/program'
import { formatHearts, formatWait, heartsFullIn, lastDays, liveStreak, xpFor } from '../lib/store'
import { moduleChallenge } from '../data/program'
import { tr } from '../lib/i18n'
import { Mascot } from './Mascot'
import { Beam } from './Fx'
import { greeting } from '../lib/gas'
import { Icon, Tile } from './Icon'
import { Inf, ProgressBar, Sheet } from './ui'
import { WORLD_OF, propFor, Deco, CloudBank, Filler, fillerFor, WorldAmbient } from './World'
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
  // декорация — с той стороны, куда тропа не ушла
  const side = Math.sin(idx * 1.05) > 0 ? 'l' : 'r'

  return (
    <li className={`jp-node ${state} ${offset}`} style={{ '--c': color, '--i': idx }}>
      {world && <Deco kind={propFor(world, idx)} side={side} big={idx % 3 === 0} />}
      {world && <Filler kind={fillerFor(world, idx)} side={side === 'l' ? 'r' : 'l'} />}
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
    </li>
  )
}

export default function Learn({ state, hearts, openLesson, openPro, notify, onFullCourse }) {
  const [streakOpen, setStreakOpen] = useState(false)
  const [chal, setChal] = useState(null)
  const program = buildProgram(state)
  const { next, totals, stages } = program
  // Состояние переживает открытие урока: после урока остаёмся в том же модуле и в том же режиме
  const saved = (() => { try { return JSON.parse(sessionStorage.getItem('gas-learn') || 'null') } catch { return null } })()
  const [view, setView] = useState(saved?.view ?? (next?.module.id ? 'path' : 'list'))
  const [modId, setModId] = useState(saved?.modId ?? next?.module.id ?? null)
  useEffect(() => { try { sessionStorage.setItem('gas-learn', JSON.stringify({ view, modId })) } catch { /* ок */ } }, [view, modId])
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
    if (view !== 'path') return
    const t = setTimeout(() => curRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 180)
    return () => clearTimeout(t)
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

  const tap = (m, n, fogged = false) => {
    if (m.proLock) return openPro()
    if (fogged) return notify(tr('Урок скрыт туманом: сначала пройди предыдущие уроки'))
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
  }

  return (
    <div className="learn">
      <header className="page-head learn-head">
        <div>
          <h1>{tr('Путь')}</h1>
        </div>
        <div className="path-stats">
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
            <Beam color={next?.module.color || 'var(--green)'} />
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
                  <small>{tr('Продолжить')}</small>
                  <b>{next.node.kind === 'read' ? tr('Конспект') : next.node.lesson.title}</b>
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
          {stages.map((st) => (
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
        let nodeIdx = 0, lessonNum = 0, fogged = false
        const world = WORLD_OF[m.id] ?? 'forest'
        // туман: с первого закрытого шага или через 4 шага после текущего
        const flat = (m.chapters || []).filter((c) => c.open || m.done).flatMap((c) => c.nodes)
        const curAt = flat.findIndex((n) => n.id === next?.node?.id)
        const lockAt = flat.findIndex((n) => n.locked && n.id !== next?.node?.id)
        const fogAt = Math.min(lockAt < 0 ? Infinity : lockAt, curAt < 0 ? Infinity : curAt + 4)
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
            <span className="w-ground" aria-hidden="true" />
            <span className="w-detail" aria-hidden="true" />
            <span className="w-horizon" aria-hidden="true" />
            <WorldAmbient world={world} />
            <ul className="jp-track">
              {(m.chapters || []).map((c, ci) => {
                if (!c.open && !m.done) return null
                return (
                  <div key={c.id} className="jp-chap-block">
                    <div className="jp-chap-label" style={{ '--c': m.color }}>
                      <b>{c.title}</b>
                    </div>
                    {c.nodes.map((n, ni) => {
                      const i = nodeIdx++
                      const isCur = next?.node?.id === n.id
                      const num = n.kind === 'lesson' ? ++lessonNum : null
                      const fog = !fogged && i >= fogAt && (fogged = true)
                      return (
                        <div key={n.id} ref={isCur ? curRef : undefined}>
                          {fog && <CloudBank />}
                          <PathNode
                            n={n}
                            color={m.color}
                            current={isCur}
                            idx={i}
                            num={num}
                            last={ni === c.nodes.length - 1}
                            world={world}
                            onOpen={() => tap(m, n, i >= fogAt)}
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
                  </div>
                )
              })}
            </ul>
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
