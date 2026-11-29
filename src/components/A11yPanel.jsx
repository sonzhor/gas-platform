import { useEffect, useState } from 'react'
import { Sheet, Toggle } from './ui'
import { SCALES, resetA11y, setA11y, useA11y } from '../lib/a11y'
import { tr, useLang } from '../lib/i18n'

// Значок «универсальный доступ»: человек в круге
export const AccessIcon = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" /><circle cx="12" cy="6.8" r="1.4" fill="currentColor" /><path d="M7 9.5l5 1 5-1M12 10.5v4M9.5 18.5l2.5-4 2.5 4" />
  </svg>
)

const ROWS = [
  ['contrast', 'Высокий контраст', 'Тёмный текст, чёткие границы и рамки'],
  ['cvd', 'Цвета для дальтонизма', 'Синий и оранжевый вместо зелёного и красного, плюс значки ✓ и ✕'],
  ['spacing', 'Больше воздуха в тексте', 'Шире межстрочный и межбуквенный интервал'],
  ['calm', 'Спокойный режим', 'Без анимаций, мигания и движения фона'],
]

function Panel({ close }) {
  useLang()
  const a = useA11y()
  const i = Math.max(0, SCALES.indexOf(a.scale))
  return (
    <div className="a11y">
      <header className="a11y-head"><span className="a11y-ico"><AccessIcon size={26} /></span><div><h2>{tr('Доступность')}</h2><small>{tr('Настройки сохраняются на этом устройстве')}</small></div></header>
      <section className="a11y-size">
        <div className="a11y-row-t"><b>{tr('Размер текста')}</b><em>{Math.round(a.scale * 100)}%</em></div>
        <div className="a11y-slider">
          <button type="button" aria-label={tr('Меньше')} disabled={i === 0} onClick={() => setA11y({ scale: SCALES[i - 1] })}>A</button>
          <input type="range" min="0" max={SCALES.length - 1} step="1" value={i} aria-label={tr('Размер текста')} aria-valuetext={`${Math.round(a.scale * 100)}%`}
            onChange={(e) => setA11y({ scale: SCALES[Number(e.target.value)] })} />
          <button type="button" className="big" aria-label={tr('Больше')} disabled={i === SCALES.length - 1} onClick={() => setA11y({ scale: SCALES[i + 1] })}>A</button>
        </div>
        <p className="a11y-demo">{tr('Экватор делит Землю на Северное и Южное полушария.')}</p>
      </section>
      <div className="card group menu a11y-list">
        {ROWS.map(([k, t, d]) => (
          <div key={k} className="srow">
            <div><b>{tr(t)}</b><small>{tr(d)}</small></div>
            <Toggle on={!!a[k]} onChange={(v) => setA11y({ [k]: v })} label={tr(t)} />
          </div>
        ))}
      </div>
      {a.cvd && (
        <div className="a11y-swatch" aria-hidden="true">
          <span className="ok">✓ {tr('Верно')}</span><span className="no">✕ {tr('Неверно')}</span>
        </div>
      )}
      <div className="a11y-foot">
        <button type="button" className="btn ghost" onClick={resetA11y}>{tr('Сбросить')}</button>
        <button type="button" className="btn" onClick={close}>{tr('Готово')}</button>
      </div>
    </div>
  )
}

/** Плавающая кнопка «Доступность» + панель. Панель открывается и событием gas:a11y (из настроек). */
export default function A11yDock({ button = true }) {
  useLang()
  const [open, setOpen] = useState(false)
  useEffect(() => { const on = () => setOpen(true); addEventListener('gas:a11y', on); return () => removeEventListener('gas:a11y', on) }, [])
  return (
    <>
      {button && <button type="button" className="a11y-fab" onClick={() => setOpen(true)} aria-label={tr('Доступность')} title={tr('Доступность')}><AccessIcon /></button>}
      {open && <Sheet onClose={() => setOpen(false)}>{(close) => <Panel close={close} />}</Sheet>}
    </>
  )
}
