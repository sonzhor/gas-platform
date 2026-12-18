import { viaServer } from '../lib/api'
import { useEffect, useMemo, useState } from 'react'
import { Icon, Tile } from './Icon'
import { Mascot } from './Mascot'
import { coachPlan } from '../lib/coach'
import { askCoach, explained } from '../lib/explain'
import { getLang, tr, translateText, useLang } from '../lib/i18n'
import '../styles/explain.css'

const LOCAL = {
  ru: (n) => `Я собрал ${n} шаг(а) на сегодня — у каждого написано, почему он здесь.`,
  kk: (n) => `Бүгінге ${n} қадам жинадым — әрқайсысының неге екені жазылған.`,
  en: (n) => `I picked ${n} step(s) for today — each one says why it is here.`,
}

// «План от Гаса»: что сделать сегодня и почему. Шаги выбирает код по данным ученика, ИИ объясняет их словами.
export default function CoachPlan({ state, program, openLesson }) {
  const lang = useLang()
  const steps = useMemo(() => coachPlan(state, program, explained(), { lang, t: translateText }), [state, program, lang])
  const sig = `${new Date().toISOString().slice(0, 10)}|${lang}|${steps.map((s) => s.key + s.lesson.id).join(',')}`
  const [note, setNote] = useState(() => { try { const c = JSON.parse(sessionStorage.getItem('gas-coach') || 'null'); return c?.sig === sig ? c.text : null } catch { return null } })

  useEffect(() => {
    if (steps.length < 2 || note || !viaServer()) return
    let live = true
    askCoach(steps.map(({ title, why }) => ({ title, why })))
      .then((r) => r.text)
      .catch(() => LOCAL[getLang()]?.(steps.length) ?? LOCAL.ru(steps.length))
      .then((text) => { if (!live) return; setNote(text); try { sessionStorage.setItem('gas-coach', JSON.stringify({ sig, text })) } catch { /* ок */ } })
    return () => { live = false }
  }, [sig])

  if (steps.length < 2) return null // одному шагу хватает кнопки «Продолжить» выше
  return (
    <section className="coach" aria-label={tr('План от Гаса на сегодня')}>
      <div className="coach-head">
        <Mascot mood="happy" size={46} />
        <div>
          <b>{tr('План от Гаса на сегодня')}</b>
          {!viaServer() ? null : note ? <p className="coach-note" translate="no">{note}</p> : <p className="coach-note wait" aria-label={tr('Гас думает')}><i /><i /><i /></p>}
        </div>
      </div>
      <ol>
        {steps.map((s, i) => (
          <li key={s.key}>
            <button type="button" className="coach-step" style={{ '--c': s.color }} onClick={() => s.lesson && openLesson(s.lesson)}>
              <Tile name={s.icon} color={s.color} size={40} />
              <span>
                <em>{`${tr('Шаг')} ${i + 1}`}</em>
                <b translate="no">{s.title}</b>
                <small className="coach-why" translate="no">{s.why}</small>
              </span>
              <Icon name="chevron" size={18} />
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
