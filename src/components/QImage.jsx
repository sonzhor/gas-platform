import { FIGS, LESSON_IMG } from './figures'
import { CoordinateGrid, LABS } from './StudyFigures'
import { tr } from '../lib/i18n'

export { LESSON_IMG }

// Подписи этих схем раскрывают ответ. В самом вопросе всегда статичный
// рисунок, чтобы положение метки и масштаб совпадали с условием.
const SPOILERS = new Set(['earth', 'volcano', 'river'])

export default function QImage({ id, hideLabels = false, study = false }) {
  const [kind, name] = String(id).includes(':') ? String(id).split(':') : ['fig', String(id)]
  if (kind === 'flag' && /^[a-z]{2}$/.test(name)) {
    return <figure className="qimg flag"><img src={`${import.meta.env.BASE_URL}flags/${name}.svg`} alt={tr('Флаг')} /></figure>
  }
  const Lab = study && LABS[name]
  if (Lab) return <Lab />
  if (name === 'grid') return <CoordinateGrid fixed />
  const Diagram = FIGS[name]
  if (!Diagram) return null
  const masked = hideLabels && SPOILERS.has(name)
  return <figure className={`qimg fig${masked ? ' masked' : ''}`}><Diagram /></figure>
}
