import { useRef, useState } from 'react'
import { Icon } from './Icon'
import { AvatarArt, GROUPS, PRESETS, SLOTS, encodeAv, parseAv, randomAv } from './AvatarArt'
import { tr } from '../lib/i18n'

// Яркость цвета: на светлых кружках галочка тёмная, иначе её не видно
const light = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255 > 0.72 }

// Конструктор аватара: крупный предпросмотр, «Случайный» и «Сбросить», четыре вкладки.
// Варианты — сетка без горизонтальной прокрутки: цвета кружками, формы — крупным планом нужной части на нейтральном фоне.
export default function AvatarBuilder({ value, onChange }) {
  const initial = useRef(value)
  const cfg = parseAv(value) ?? parseAv('av:110000000000')
  const [tab, setTab] = useState(1)
  const g = GROUPS[tab]
  const pick = (i, v) => { const c = [...cfg]; c[i] = v; onChange(encodeAv(c)) }

  return (
    <div className="ab">
      <div className="ab-top">
        <div className="ab-big" key={value}><AvatarArt cfg={cfg} /></div>
        <div className="ab-side">
          <button type="button" className="ab-btn" onClick={() => onChange(randomAv())}><Icon name="sparkles" size={16} />{tr('Случайный')}</button>
          <button type="button" className="ab-btn ghost" disabled={value === initial.current} onClick={() => onChange(initial.current)}><Icon name="redo" size={16} />{tr('Сбросить')}</button>
        </div>
      </div>

      <div className="ab-tabs" role="tablist">
        {GROUPS.map((x, k) => <button type="button" role="tab" aria-selected={k === tab} key={x.label} className={k === tab ? 'on' : ''} onClick={() => setTab(k)}>{tr(x.label)}</button>)}
      </div>

      {g.presets ? (
        <div className="ab-grid" role="listbox" aria-label={tr('Готовые')}>
          {PRESETS.map((p) => (
            <button type="button" role="option" aria-selected={p === value} key={p} className={`ab-opt ${p === value ? 'on' : ''}`} onClick={() => onChange(p)} aria-label={tr('Готовые')}>
              <span className="ab-thumb"><AvatarArt cfg={parseAv(p)} /></span>
              {p === value && <i className="ab-ck" aria-hidden="true"><Icon name="check" size={12} /></i>}
            </button>
          ))}
        </div>
      ) : g.slots.map((i) => {
        const t = SLOTS[i]
        return (
          <div className="ab-sec" key={t.i}>
            <span className="ab-lbl">{tr(t.label)}</span>
            {t.kind === 'color' ? (
              <div className="ab-grid sw" role="listbox" aria-label={tr(t.label)}>
                {t.colors.map((col, v) => (
                  <button type="button" role="option" aria-selected={cfg[t.i] === v} key={v} className={`ab-sw ${cfg[t.i] === v ? 'on' : ''} ${light(col) ? 'lt' : ''}`} style={{ '--c': col }} onClick={() => pick(t.i, v)} aria-label={`${tr(t.label)}: ${v + 1}`}>
                    {cfg[t.i] === v && <Icon name="check" size={18} />}
                  </button>
                ))}
              </div>
            ) : (
              <div className="ab-grid" role="listbox" aria-label={tr(t.label)}>
                {Array.from({ length: t.n }, (_, v) => {
                  const c = [...cfg]; c[t.i] = v
                  // очки закрывают глаза и брови — в миниатюрах этих рядов их временно снимаем
                  if (t.bare && (c[5] === 1 || c[5] === 2)) c[5] = 0
                  const on = cfg[t.i] === v
                  return (
                    <button type="button" role="option" aria-selected={on} key={v} className={`ab-opt ${on ? 'on' : ''}`} onClick={() => pick(t.i, v)} aria-label={`${tr(t.label)}: ${v + 1}`}>
                      <span className="ab-thumb"><AvatarArt cfg={c} view={t.view} plain /></span>
                      {on && <i className="ab-ck" aria-hidden="true"><Icon name="check" size={12} /></i>}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
