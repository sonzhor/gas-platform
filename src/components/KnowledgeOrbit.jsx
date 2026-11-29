import { useState } from 'react'
import { Icon } from './Icon'
import { Mascot } from './Mascot'
import { Beam } from './Fx'
import { SKILLS } from '../data/placement'
import { skillsReport } from '../data/program'
import { STATUS_LABEL, replan } from '../lib/plan'
import { getLang, tr, useLang } from '../lib/i18n'
import '../styles/orbit.css'

// «Планета знаний»: Гас в центре, вокруг — 8 навыков-спутников. Кольцо спутника показывает состояние темы,
// а под орбитой написано, на чём это основано (диагностика и уроки). Процентов «знания» не выдумываем.
// learning — ответы в уроках уже есть, но для вывода «уверенно» или «пробелы» их пока мало
const FILL = { strong: 100, base: 70, learning: 50, weak: 40, gap: 15, partial: 25, nodata: 0 }
const NEED = { gap: 0, weak: 1, partial: 2, learning: 3, nodata: 4, base: 5, strong: 6 } // что предлагать первым
const MOOD = { strong: 'proud', base: 'happy', learning: 'happy', weak: 'think', gap: 'wave', partial: 'think', nodata: 'happy' }
const LABEL = { ...STATUS_LABEL, learning: 'Изучаешь' }
const FROM_PRACTICE = { solid: 'strong', learning: 'learning', weak: 'weak', nodata: 'nodata' }
const ASK = {
  ru: (t) => `Помоги мне с темой «${t}»: задай один вопрос, чтобы понять, что я уже знаю.`,
  kk: (t) => `«${t}» тақырыбы бойынша көмектес: не білетінімді түсіну үшін бір сұрақ қой.`,
  en: (t) => `Help me with the topic “${t}”: ask me one question to find out what I already know.`,
}

function skillList(state) {
  const per = replan(state)?.per
  const health = skillsReport(state)
  return SKILLS.map((k) => {
    const p = per?.[k.id]
    const h = health[k.id]
    const practice = p?.practice ?? (h?.items ? h : null)
    let status = p?.status ?? FROM_PRACTICE[h?.status] ?? 'nodata'
    if (status === 'nodata' && practice) status = 'learning'
    return { ...k, status, n: p?.n ?? 0, right: p?.right ?? 0, practice }
  })
}

export default function KnowledgeOrbit({ state }) {
  useLang()
  const skills = skillList(state)
  const first = [...skills].sort((a, b) => NEED[a.status] - NEED[b.status])[0]
  const [picked, setPicked] = useState(null)
  const cur = skills.find((s) => s.id === picked) ?? first
  const ask = () => dispatchEvent(new CustomEvent('gas:ask', { detail: (ASK[getLang()] ?? ASK.ru)(tr(cur.title)) }))

  return (
    <section className="orbit-wrap tw:rounded-3xl tw:border-2 tw:border-line tw:bg-card tw:p-4 tw:overflow-hidden">
      <Beam color={cur.color} duration={6} />
      <header className="tw:text-center">
        <h2 className="tw:m-0 tw:justify-center! tw:text-lg tw:font-black tw:text-ink">{tr('Планета знаний')}</h2>
        <p className="tw:m-0 tw:mt-1 tw:text-xs tw:text-muted">{tr('Нажми на спутник — увидишь, на чём основана оценка')}</p>
      </header>

      <div className={`orbit ${picked ? 'held' : ''}`}>
        <i className="orbit-path" aria-hidden="true" />
        <i className="orbit-path inner" aria-hidden="true" />
        <div className="orbit-core"><Mascot mood={MOOD[cur.status]} size={104} /></div>
        <div className="orbit-ring">
          {skills.map((s, i) => (
            <div key={s.id} className="orbit-slot" style={{ '--a': `${(360 / skills.length) * i}deg`, '--c': s.color, '--p': FILL[s.status], '--i': i }}>
              <button type="button" className={`orbit-moon st-${s.status} ${s.id === cur.id ? 'on' : ''}`} onClick={() => setPicked(s.id)}
                aria-pressed={s.id === cur.id} aria-label={`${tr(s.title)}: ${tr(LABEL[s.status])}`}>
                <span><Icon name={s.icon} size={24} /></span>
              </button>
            </div>
          ))}
        </div>
      </div>

      <div key={cur.id} className="orbit-card tw:rounded-2xl tw:p-3" style={{ '--c': cur.color }}>
        {!picked && <small className="tw:block tw:text-xs tw:font-extrabold tw:uppercase tw:tracking-wide tw:text-muted">{tr('Здесь стоит начать')}</small>}
        <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
          <b className="tw:text-base tw:text-ink">{tr(cur.title)}</b>
          <em className="orbit-status">{tr(LABEL[cur.status])}</em>
        </div>
        <p className="tw:m-0 tw:mt-1 tw:text-xs tw:text-muted">
          {cur.n > 0 && <span><span>{tr('Диагностика, верных ответов:')}</span> <b>{cur.right}/{cur.n}</b>. </span>}
          {cur.practice && <span><span>{tr('Уроки, закреплено вопросов:')}</span> <b>{cur.practice.solid}/{cur.practice.items}</b>.</span>}
          {!cur.n && !cur.practice && <span>{tr('Пока нет ответов по этой теме.')}</span>}
        </p>
        <button type="button" className="btn tw:mt-3 tw:w-full" onClick={ask}>{tr('Разобрать с Гасом')}</button>
      </div>
    </section>
  )
}
