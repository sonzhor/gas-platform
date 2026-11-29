import { olympiadLessons } from '../data/courses'
import { lastDays, levelProgress } from '../lib/store'
import { tr } from '../lib/i18n'
import { Icon } from './Icon'
import { ProgressBar } from './ui'
import { SecHead } from './StatTiles'

const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const WD_FULL = ['понедельникам', 'вторникам', 'средам', 'четвергам', 'пятницам', 'субботам', 'воскресеньям']
const wdOf = (date) => (new Date(`${date}T00:00:00`).getDay() + 6) % 7

/** Расчёты для Pro-статистики. Вынесено отдельно, чтобы не смешивать с разметкой. */
export function insights(state, program, goal) {
  const act = state.activity || {}
  const xpOf = (d) => act[d.date] ?? 0
  const d14 = lastDays(14).map(xpOf), d30 = lastDays(30).map(xpOf)
  const prevWeek = d14.slice(0, 7).reduce((a, b) => a + b, 0), thisWeek = d14.slice(7).reduce((a, b) => a + b, 0)
  const delta = prevWeek ? Math.round(((thisWeek - prevWeek) / prevWeek) * 100) : 0 // от нуля процент не считаем
  const fromZero = !prevWeek && thisWeek > 0

  const sum = Array(7).fill(0), cnt = Array(7).fill(0)
  for (const [date, xp] of Object.entries(act)) if (xp > 0) { const i = wdOf(date); sum[i] += xp; cnt[i]++ }
  const byWd = sum.map((s, i) => (cnt[i] ? Math.round(s / cnt[i]) : 0))
  // «лучший день недели» — вывод, а не факт: нужно хотя бы 3 дня занятий, иначе по одному дню советовать рано
  const bestWd = cnt.reduce((x, y) => x + y, 0) >= 3 && byWd.some(Boolean) ? byWd.indexOf(Math.max(...byWd)) : -1

  const perDay = d14.reduce((a, b) => a + b, 0) / 14
  const toLevel = perDay > 0 ? Math.ceil((100 - levelProgress(state.xp)) / perDay) : null

  const free = program.modules.filter((m) => !m.proLock)
  const total = free.reduce((a, m) => a + (m.total || 0), 0), done = free.reduce((a, m) => a + (m.doneN || 0), 0)
  // Темп — пройденные уроки основного курса в неделю с момента регистрации. Раньше считались все уроки (и олимпиадные),
  // а за срок брали минимум неделю: первый день давал «≈ 90 недель». Теперь меньше трёх дней данных — прогноза нет.
  const joined = state.joined ? new Date(state.joined).getTime() : NaN
  const days = Number.isFinite(joined) ? (Date.now() - joined) / 864e5 : 0
  const rate = days >= 3 && done > 0 ? done / (days / 7) : 0
  const toEnd = total > done && rate > 0 ? Math.ceil((total - done) / rate) : null

  const oly = olympiadLessons.map((l) => state.completed?.[l.id]).filter((v) => v != null)
  const olyIds = new Set(olympiadLessons.map((l) => l.id))
  const olyMist = (state.mistakes || []).filter((m) => olyIds.has(m.lesson)).length

  return {
    best: state.bestStreak ?? 0,
    active30: d30.filter((x) => x > 0).length, hits30: d30.filter((x) => x >= goal).length,
    perDay: Math.round(perDay), prevWeek, thisWeek, delta, fromZero,
    byWd, bestWd, toLevel, toEnd, courseLeft: total - done, courseDone: total > 0 && done >= total,
    oly: { done: oly.length, all: olympiadLessons.length, mist: olyMist },
  }
}

// Верхний блок Pro-статистики: сводка, неделя к неделе, лучшие дни, прогноз, олимпиада
export default function ProInsights({ state, program, goal }) {
  const k = insights(state, program, goal)
  const peak = Math.max(1, ...k.byWd)
  return (
    <div className="pi">
      <section className="ps-sec">
        <SecHead icon="medal" color="#8b5cf6">{tr('Сводка')}</SecHead>
        <div className="pi-grid">
          <div><b>{k.best}</b><small>{tr('лучшая серия, дн.')}</small></div>
          <div><b>{k.active30}<em>/30</em></b><small>{tr('дней с занятиями')}</small></div>
          <div><b>{k.hits30}<em>/30</em></b><small>{tr('цель выполнена')}</small></div>
          <div><b>{k.perDay}</b><small>{tr('XP в день (14 дн.)')}</small></div>
        </div>
      </section>

      <section className="ps-sec">
        <SecHead icon="chart" color="#16a34a">{tr('Последние 7 дней')}</SecHead>
        <div className="pi-wk">
          {[[tr('Предыдущие 7 дн.'), k.prevWeek, false], [tr('Последние 7 дн.'), k.thisWeek, true]].map(([name, v, now]) => (
            <div key={name} className={now ? 'now' : ''}>
              <span>{name}</span>
              <i style={{ width: `${Math.max(4, (v / Math.max(1, k.prevWeek, k.thisWeek)) * 100)}%` }} />
              <b>{v} XP</b>
            </div>
          ))}
        </div>
        <p className={`pi-delta ${k.fromZero || k.delta > 0 ? 'up' : k.delta < 0 ? 'down' : ''}`}>
          {k.fromZero ? tr('Неделей раньше занятий не было') : k.delta === 0 ? tr('Темп не изменился') : `${k.delta > 0 ? '▲' : '▼'} ${Math.abs(k.delta)}% ${tr(k.delta > 0 ? 'активнее прошлой недели' : 'спокойнее прошлой недели')}`}
        </p>
      </section>

      <section className="ps-sec">
        <SecHead icon="calendar" color="#0ea5e9" aside={tr('средний XP')}>{tr('Ваши лучшие дни')}</SecHead>
        <div className="pi-wd">
          {k.byWd.map((v, i) => (
            <div key={WD[i]} className={i === k.bestWd ? 'best' : ''}>
              <span className="bar"><i style={{ height: `${Math.max(v ? 8 : 0, (v / peak) * 100)}%` }} /></span>
              <small>{tr(WD[i])}</small>
            </div>
          ))}
        </div>
        <p className="ps-note">{k.bestWd >= 0 ? `${tr('Лучше всего вы занимаетесь по')} ${tr(WD_FULL[k.bestWd])}` : tr('Позанимайтесь несколько дней — покажем, когда вы в ударе.')}</p>
      </section>

      <section className="ps-sec">
        <SecHead icon="rocket" color="#f97316">{tr('Прогноз при вашем темпе')}</SecHead>
        <div className="pi-fc">
          <div><Icon name="zap" size={18} /><span>{tr('Следующий уровень')}</span><b>{k.toLevel == null ? '—' : k.toLevel > 60 ? tr('больше 2 месяцев') : `≈ ${k.toLevel} ${tr('дн.')}`}</b></div>
          <div><Icon name="map" size={18} /><span>{tr('Конец основного курса')}</span><b>{k.courseDone ? tr('пройден') : k.toEnd == null ? '—' : k.toEnd > 104 ? tr('больше 2 лет') : `≈ ${k.toEnd} ${tr('нед.')}`}</b></div>
        </div>
        {k.toEnd != null && k.toEnd <= 104 && <p className="ps-note">{`${tr('Осталось уроков')}: ${k.courseLeft}`}</p>}
      </section>

      <section className="ps-sec">
        <SecHead icon="trophy" color="#f59e0b" aside={`${k.oly.done} / ${k.oly.all}`}>{tr('Олимпиадный модуль')}</SecHead>
        <ProgressBar value={k.oly.done} max={k.oly.all} />
        <p className="ps-note">{k.oly.done ? `${tr('Ошибок в олимпиадных уроках')}: ${k.oly.mist}` : tr('Начните с первого олимпиадного урока — здесь появится ваш прогресс.')}</p>
      </section>
    </div>
  )
}
