import { useState } from 'react'
import { achievements } from '../data/achievements'
import Achievements, { Badge } from './Achievements'
import { buildProgram } from '../data/program'
import { nameOf } from '../data/world'
import { viaServer } from '../lib/api'
import { emailOf, usernameOf } from '../lib/auth'
import { level, levelProgress, levelTitle, lastDays, liveStreak } from '../lib/store'
import EditProfile from './EditProfile'
import { tr, getLang } from '../lib/i18n'
import { Icon, Tile } from './Icon'
import { Avatar, ProgressBar, Sheet } from './ui'
import { StatTiles, SecHead, TILE_COLORS } from './StatTiles'
import ProInsights from './ProInsights'
import KnowledgeOrbit from './KnowledgeOrbit'
import { SKILLS } from '../data/placement'
import { STATUS_LABEL } from '../lib/diagnosis'

const LOC = { ru: 'ru-RU', kk: 'kk-KZ', en: 'en-US' }
const SINCE = { ru: 'С', kk: 'Басталған күні:', en: 'Since' }
const fmt = (iso) => (getLang() === 'ru'
  ? new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^\d+\s/, '')
  : new Date(iso).toLocaleDateString(LOC[getLang()] ?? 'ru-RU', { month: 'long', year: 'numeric' }))

const Count = ({ v }) => <>{v}</>

// Подробная статистика — только для Pro
const WD_HEAD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']
export function ProStats({ state, program, goal }) {
  const { answered, correct } = state.stats
  const acc = answered ? Math.round((correct / answered) * 100) : 0
  const cells = lastDays(35).map((d) => ({ ...d, xp: state.activity?.[d.date] ?? 0 }))
  const lead = (new Date(`${cells[0].date}T00:00:00`).getDay() + 6) % 7
  const active = Object.values(state.activity || {}).filter((v) => v > 0)
  const avg = active.length ? Math.round(active.reduce((a, b) => a + b, 0) / active.length) : 0
  const best = Math.max(0, ...active)
  const activeCal = cells.filter((c) => c.xp > 0).length
  const level = (xp) => (xp <= 0 ? 0 : xp < goal * 0.5 ? 1 : xp < goal ? 2 : 3)
  const d14 = lastDays(14).map((d) => ({ ...d, xp: state.activity?.[d.date] ?? 0 }))
  const peak = Math.max(goal, ...d14.map((d) => d.xp), 1)
  const total14 = d14.reduce((a, d) => a + d.xp, 0)
  const hits = d14.filter((d) => d.xp >= goal).length
  const sections = program.modules
    .filter((m) => m.acc)
    .map((m) => ({ id: m.id, title: m.title, icon: m.icon, color: m.color, n: m.acc.a, pct: Math.round((m.acc.c / m.acc.a) * 100) }))
    .sort((a, b) => a.pct - b.pct)
  const byLesson = {}
  ;(state.mistakes || []).forEach((m) => { if (m.lesson) byLesson[m.lesson] = (byLesson[m.lesson] || 0) + 1 })
  const mist = Object.entries(byLesson).sort((a, b) => b[1] - a[1]).slice(0, 4)
  const tone = (p) => (p >= 80 ? 'ok' : p >= 60 ? 'mid' : 'low')
  const skills = state.placement?.plan?.skills

  return (
    <div className="ps">
      <ProInsights state={state} program={program} goal={goal} />
      <section className="ps-sec ps-top">
        <div className="ps-ring" style={{ '--p': acc }}><b>{answered ? `${acc}%` : '—'}</b><small>{tr('точность')}</small></div>
        <StatTiles cols={3} items={[['check', '#0ea5e9', answered, tr('ответов')], ['zap', '#f59e0b', avg, tr('средний день, XP')], ['star', '#f97316', best, tr('рекорд дня, XP')]]} />
      </section>

      <section className="ps-sec">
        <SecHead icon="chart" color="#16a34a" aside={`${total14} XP`}>{tr('Динамика · 14 дней')}</SecHead>
        <div className="ps-bars">
          {d14.map((d) => (
            <div key={d.date} className="ps-bc" title={`${d.date}: ${d.xp} XP`}>
              <span className="ps-bt"><i className={d.xp >= goal ? 'hit' : d.xp > 0 ? 'part' : ''} style={{ height: `${Math.max(d.xp ? 8 : 0, (d.xp / peak) * 100)}%` }} /></span>
              <small>{Number(d.date.slice(-2))}</small>
            </div>
          ))}
        </div>
        <p className="ps-note">{`${tr('Цель выполнена')}: ${hits} / 14`}</p>
      </section>

      <section className="ps-sec">
        <SecHead icon="calendar" color="#0ea5e9" aside={`${tr('Активных дней')}: ${activeCal}`}>{tr('Календарь · 5 недель')}</SecHead>
        <div className="ps-cal">
          {WD_HEAD.map((d) => <em key={d}>{d}</em>)}
          {Array.from({ length: lead }, (_, i) => <i key={`b${i}`} className="blank" />)}
          {cells.map((c, i) => {
            const day = Number(c.date.slice(-2)), other = c.date.slice(5, 7) !== cells[cells.length - 1].date.slice(5, 7)
            return (
              <i key={c.date} className={`l${level(c.xp)} ${i === cells.length - 1 ? 'today' : ''} ${other ? 'om' : ''}`} title={`${c.date}: ${c.xp} XP`}>
                <span>{day}</span>
                {day === 1 && <small>{tr(MONTHS_SHORT[Number(c.date.slice(5, 7)) - 1])}</small>}
              </i>
            )
          })}
        </div>
      </section>

      {skills && (
        <section className="ps-sec">
          <SecHead icon="target" color="#8b5cf6">{tr('Навыки')}</SecHead>
          <div className="ps-skills">
            {SKILLS.map((k) => {
              const st = skills[k.id]?.status || 'nodata'
              return <div key={k.id} className={`ps-skill st-${st}`} style={{ '--c': k.color }}><span className="ps-name"><Icon name={k.icon} size={16} /><span>{tr(k.title)}</span></span><i>{tr(STATUS_LABEL[st])}</i></div>
            })}
          </div>
        </section>
      )}

      <section className="ps-sec">
        <SecHead icon="map" color="#f59e0b" aside={tr('слабые — сверху')}>{tr('Точность по разделам')}</SecHead>
        {sections.length ? sections.map((m) => (
          <div key={m.id} className="ps-row2" style={{ '--c': m.color }}>
            <span className="ps-name"><Icon name={m.icon} size={16} /><span>{m.title}</span></span>
            <b className={`ps-pct ${tone(m.pct)}`}>{m.pct}%</b>
            <span className="ps-bar"><i className={tone(m.pct)} style={{ width: `${m.pct}%` }} /></span>
          </div>
        )) : <p className="ps-empty">{tr('Пройдите несколько уроков — здесь появится точность по каждому разделу.')}</p>}
      </section>

      <section className="ps-sec">
        <SecHead icon="redo" color="#ef4444" aside={`${(state.mistakes || []).length} ${tr('в памяти')}`}>{tr('Разбор ошибок')}</SecHead>
        {mist.length ? mist.map(([name, n]) => (
          <div key={name} className="ps-row ps-mist"><span className="ps-name"><span>{name}</span></span><b className="ps-pct low">{n}</b></div>
        )) : <p className="ps-empty">{tr('Ошибок нет — так держать!')}</p>}
      </section>
    </div>
  )
}

export default function Profile({
  openAdmin,
  uid,
  state,
  sync,
  updateProfile,
  openPro,
  openSettings,
  goTab,
  notify,
  pending,
}) {
  const [edit, setEdit] = useState(false)
  const [selAch, setSelAch] = useState(null)
  const [tab, setTab] = useState('overview') // overview | stats | ach
  const { profile } = state
  const got = achievements.filter((a) => a.test(state))
  const server = viaServer()
  const username = usernameOf(uid)
  const lp = levelProgress(state.xp)
  const lv = level(state.xp)
  const program = buildProgram(state)
  const { answered, correct } = state.stats
  const accuracy = answered ? Math.round((correct / answered) * 100) : null
  const days = lastDays(7).map((d) => ({ ...d, xp: state.activity[d.date] ?? 0 }))
  const peak = Math.max(state.profile.goal || 20, ...days.map((d) => d.xp), 1)
  const lessonsDone = Object.keys(state.completed || {}).length
  const weekXp = days.reduce((a, d) => a + d.xp, 0)
  const freeMods = program.modules.filter((m) => !m.proLock)
  const modsDone = freeMods.filter((m) => m.done).length

  const [clicks, setClicks] = useState(0)
  const onLogo = () => {
    const n = clicks + 1
    setClicks(n)
    if (n >= 5) {
      setClicks(0)
      openAdmin()
    }
  }

  return (
    <div className="profile-page">
      <aside className="profile-side">
      <header className="profile-hero pf2" style={{ '--pc': profile.color || 'var(--green)' }}>
        <button type="button" className="pf-gear-btn" onClick={openSettings} aria-label={tr('Настройки')} title={tr('Настройки')}><Icon name="settings" size={20} /></button>

        <div className="profile-id">
          <button type="button" className="profile-avatar-btn" onClick={onLogo} aria-label={tr('Аватар')}>
            <Avatar emoji={profile.avatar} name={profile.name} color={profile.color} size={96} />
          </button>
          <div className="profile-id-txt">
            <h1 className="profile-name"><span>{profile.name || tr('Географ')}</span>{state.pro && <span className="badge gold"><Icon name="crown" size={12} /> Pro</span>}</h1>
            <p className="profile-handle">{username ? `@${username}` : emailOf(uid) || tr('локальный аккаунт')}</p>
            <button type="button" className="pf-edit-btn" onClick={() => setEdit(true)}><Icon name="edit" size={14} />{tr('Изменить профиль')}</button>
          </div>
        </div>

        <div className="pf-quiet">
          {[[liveStreak(state), tr('серия')], [state.xp, 'XP'], [accuracy == null ? '—' : `${accuracy}%`, tr('точность')], [got.length, tr('наград')]].map(([v, l]) => (
            <div key={l}><b>{v}</b><small>{l}</small></div>
          ))}
        </div>

        {server && (
          <p className={`syncline ${sync.error ? 'bad' : ''}`}>
            <Icon name={sync.error ? 'cloudoff' : 'shield'} size={12} />
            {sync.error
              ? tr('Нет связи — на устройстве')
              : sync.at
                ? tr(`Сохранено · ${new Date(sync.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`)
                : tr('Синхронизация…')}
          </p>
        )}
      </header>

      <section className="profile-level pl2">
        <div className="pl2-body">
          <div className="pl-top">
            <b>{tr('Уровень')} {lv}</b>
            <span>{tr(levelTitle(state.xp))}</span>
            <em>{lp} / 100 XP</em>
          </div>
          <ProgressBar value={lp} max={100} />
        </div>
      </section>
      </aside>

      <div className="profile-main">
      <nav className="profile-tabs" role="tablist">
        {[
          ['overview', 'Обзор'],
          ['stats', 'Статистика'],
          ['ach', 'Награды'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'on' : ''}
            onClick={() => setTab(id)}
          >
            {tr(label)}
          </button>
        ))}
      </nav>

      {tab === 'overview' && (
        <div className="profile-panel">
          <KnowledgeOrbit state={state} />
          <SecHead icon="map" color="#16a34a">{tr('Прогресс')}</SecHead>
          <div className="card list profile-mod-list">
            {freeMods.slice(0, 6).map((m) => (
              <div key={m.id} className="row" style={{ '--c': m.color }}>
                <span className="rowt">
                  <Icon name={m.icon} size={16} style={{ color: m.color, flexShrink: 0 }} />
                  <span className="rowt-name">{m.title}</span>
                  <small>{m.doneN}/{m.total}</small>
                </span>
                <ProgressBar value={m.doneN} max={m.total || 1} />
              </div>
            ))}
          </div>

        </div>
      )}

      {tab === 'stats' && (
        <div className="profile-panel profile-stats-panel">
          <StatTiles items={[
            ['medal', TILE_COLORS.level, state.bestStreak ?? 0, tr('рекорд')], ['calendar', TILE_COLORS.week, weekXp, tr('за неделю')],
            ['timer', TILE_COLORS.blitz, state.records?.blitz ?? 0, tr('блиц')], ['book', TILE_COLORS.lessons, lessonsDone, tr('уроков')],
          ]} />

          <SecHead icon="calendar" color="#16a34a">{tr('Неделя')}</SecHead>
          <div className="card chart">
            {days.map((d) => (
              <div key={d.date} className="col">
                <div className="barv">
                  <i className={d.xp >= (state.profile.goal || 20) ? 'hit' : ''} style={{ height: `${(d.xp / peak) * 100}%` }} />
                </div>
                <small>{d.label}</small>
              </div>
            ))}
          </div>
          <p className="cap">{tr('Зелёный — цель')} {state.profile.goal || 20} XP</p>

          {state.pro ? (
            <>
              <SecHead icon="crown" color="#f59e0b" aside="Pro">{tr('Подробная статистика')}</SecHead>
              <ProStats state={state} program={program} goal={state.profile.goal || 20} />
            </>
          ) : (
            <>
          <SecHead icon="list" color="#0ea5e9">{tr('По разделам')}</SecHead>
          <div className="card list profile-mod-list">
            {freeMods.map((m) => (
              <div key={m.id} className="row" style={{ '--c': m.color }}>
                <span className="rowt">
                  <Icon name={m.icon} size={16} style={{ color: m.color, flexShrink: 0 }} />
                  <span className="rowt-name">{m.title}</span>
                  <small>{m.doneN}/{m.total}</small>
                </span>
                <ProgressBar value={m.doneN} max={m.total || 1} />
              </div>
            ))}
          </div>

          {answered > 0 && (
            <div className="profile-acc-card">
              <div className="acc-head"><span>{tr('Ответов:')} <b>{answered}</b></span><span>{tr('Верных:')} <b>{correct}</b></span></div>
              <div className="acc-bar"><i style={{ width: `${accuracy ?? 0}%` }} /></div>
              <small>{accuracy ?? 0}%</small>
            </div>
          )}

            </>
          )}

          <button type="button" className={`plink plink2 ${state.pro ? 'on' : ''}`} onClick={openPro}>
            <span className="plink-ico"><Icon name="crown" size={20} /></span>
            <span className="plink-txt">
              <b>{state.pro ? tr('GAS Pro активен') : tr('GAS Pro')}</b>
              <small>{state.pro
                ? `${state.proPlan === 'year' ? tr('Год') : tr('Месяц')}${state.proUntil ? ` · ${tr('до')} ${new Date(state.proUntil).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}`
                : tr('Подробная статистика, безлимит и олимпиады')}</small>
            </span>
            <Icon name="chevron" size={16} style={{ flexShrink: 0 }} />
          </button>
        </div>
      )}

      {tab === 'ach' && (
        <div className="profile-panel">
          <Achievements state={state} onOpen={setSelAch} />
        </div>
      )}
      </div>

      {selAch && (
        <Sheet onClose={() => setSelAch(null)}>
          {(close) => {
            const on = got.some((g) => g.id === selAch.id)
            return (
              <div className="ach-sheet">
                <Badge a={selAch} on={on} size={84} />
                <h2>{tr(selAch.title)}</h2>
                <span className={`ach-status ${on ? 'on' : ''}`}>{on ? tr('Получено') : tr('Ещё не получено')}</span>
                <div className="ach-req"><small>{tr('Условие')}</small><b>{tr(selAch.text)}</b></div>
                <button type="button" className="btn ghost" onClick={close}>{tr('Закрыть')}</button>
              </div>
            )
          }}
        </Sheet>
      )}

      {edit && (
        <EditProfile
          profile={profile}
          onSave={(p) => {
            updateProfile(p)
            setEdit(false)
          }}
          onClose={() => setEdit(false)}
        />
      )}
    </div>
  )
}
