import { Icon } from './Icon'
import QImage from './QImage'
import SpeakButton from './SpeakButton'
import { tr, translateText, useLang } from '../lib/i18n'
import { MODULES } from '../data/program'
import { READS } from '../data/learn-reads'

// Главное из конспекта главы: строки «Запомните» карточек
const chapterOf = new Map(MODULES.flatMap((m) => m.chapters.flatMap((c) => c.lessons.map((id) => [id, c.id]))))
const chapterKeys = (id) => (READS[chapterOf.get(id)]?.cards ?? []).map((c) => c.key).filter(Boolean).map((k) => translateText(k))

// Текст урока → 2–5 коротких тезисов. Сначала переводим целиком (так он лежит в словаре), потом режем на предложения.
const SPLIT = /(?<=[.!?…])\s+(?=[A-ZА-ЯЁӘҒҚҢӨҰҮҺІ0-9«(])/
export function points(text) {
  const t = translateText(String(text ?? '')).trim()
  if (!t) return []
  const parts = t.split(SPLIT).map((s) => s.trim()).filter(Boolean)
  // слишком короткие обрывки («1 а.е.).») приклеиваем к предыдущему
  const out = []
  for (const p of parts) (p.length < 18 && out.length ? (out[out.length - 1] += ` ${p}`) : out.push(p))
  return out.slice(0, 6)
}
/** Тезисы урока на текущем языке: текст урока + главное из конспекта главы, если текст короткий. */
export function lessonPoints(lesson) {
  const own = points(lesson?.text)
  return own.length >= 3 ? own : [...own, ...chapterKeys(lesson?.id).filter((k) => !own.includes(k))].slice(0, 4)
}

// «Широта — угол от экватора…» → термин выделяем жирным
const Term = ({ s }) => {
  const i = s.indexOf(' — ')
  return i > 0 && i < 36 ? <><b>{s.slice(0, i)}</b>{s.slice(i)}</> : s
}

export default function LessonIntro({ lesson, pic, qs, xp, onStart }) {
  useLang()
  const pts = lesson.test || lesson.review ? [] : lessonPoints(lesson)
  const kind = lesson.test ? 'Проверка' : lesson.review ? 'Повторение' : 'Урок'
  return (
    <div className="pop lesson-intro li3">
      <small className="kicker" style={{ '--c': lesson.color }}><Icon name={lesson.test ? 'target' : 'book'} size={14} /> {tr(kind)}</small>
      <h1>{lesson.title}</h1>
      {pic && <QImage study id={pic} />}
      {pts.length >= 2 ? (
        <section className="kons" aria-label={tr('Конспект урока')}>
          <header>
            <span><Icon name="bulb" size={16} /> {tr('Конспект урока')}</span>
            <SpeakButton text={() => pts.join(' ')} />
          </header>
          {/* тезисы уже переведены — DOM-переводчик их не трогает */}
          <ol translate="no">{pts.map((p, i) => <li key={i}><Term s={p} /></li>)}</ol>
        </section>
      ) : <p className="text">{lesson.text}</p>}
      {lesson.goal && <div className="rd-goal"><Icon name="target" size={18} /><div><small>Цель урока</small><p>{lesson.goal}</p></div></div>}
      <div className="meta"><span><Icon name="target" size={15} />{`${qs} вопр.`}</span><span><Icon name="timer" size={15} />{`~${Math.max(1, Math.round(qs * 0.5))} мин`}</span><span><Icon name="zap" size={15} />{`до +${xp} XP`}</span></div>
      <button className="btn" onClick={onStart}>{tr('К вопросам')}</button>
      <p className="hint-keys">Enter — начать · 1–3 — ответ · H — подсказка</p>
    </div>
  )
}
