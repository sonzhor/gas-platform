import { useMemo, useState } from 'react'
import { INFO } from '../data/capitals'
import { Sheet } from './ui'
import { Icon } from './Icon'
import { flagUrl } from '../data/flags'

const ALL = Object.entries(INFO).map(([id, c]) => ({ id, name: c.name, cap: c.cap })).sort((a, b) => a.name.localeCompare(b.name, 'ru'))
const TINTS = ['#16a34a', '#0ea5e9', '#6366f1', '#a855f7', '#ec4899', '#f97316', '#14b8a6', '#f59e0b']
const tint = (id) => TINTS[Number(id) % TINTS.length]
const norm = (s) => (s || '').toLowerCase().replace(/ё/g, 'е')

// Значок страны: плоский флаг в стиле сайта; если файла нет или он не загрузился — первая буква на цветном фоне
const Mark = ({ id, size = 40 }) => {
  const c = INFO[id], url = c ? flagUrl(id) : ''
  const [bad, setBad] = useState(false)
  const flag = url && !bad
  return (
    <span className={`cp-mark ${flag ? 'flag' : ''}`} style={{ '--k': id ? tint(id) : 'var(--muted)', width: size, height: size }} aria-hidden="true">
      {flag
        ? <img src={url} alt="" width={size} height={Math.round(size * 0.722)} loading="lazy" decoding="async" draggable="false" onError={() => setBad(true)} />
        : (c ? c.name.charAt(0) : <Icon name="globe" size={18} />)}
    </span>
  )
}

// Выбор страны: красивая кнопка + окно с поиском вместо серого системного select
export default function CountryPicker({ label, value, onChange, empty = 'Не указана', title }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const cur = INFO[value]
  const list = useMemo(() => {
    const n = norm(q.trim())
    return n ? ALL.filter((c) => norm(c.name).includes(n) || norm(c.cap).includes(n)) : ALL
  }, [q])
  const close = () => { setOpen(false); setQ('') }

  return (
    <div className="cp-field">
      <span className="cp-label">{label}</span>
      <button type="button" className={`cp-btn ${cur ? 'has' : ''}`} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Mark id={cur ? value : ''} />
        <span className="cp-txt">
          <b>{cur ? cur.name : empty}</b>
          {cur?.cap && <small>{cur.cap}</small>}
        </span>
        <Icon name="chevron" size={16} className="cp-chev" />
      </button>

      {open && (
        <Sheet onClose={close}>
          {(done) => (
            <div className="cp-sheet">
              <div className="cp-top">
                <h2>{title || label}</h2>
                <label className="cp-search">
                  <Icon name="search" size={18} />
                  <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Страна или столица" autoComplete="off" enterKeyHint="search" />
                  {q && <button type="button" onClick={() => setQ('')} aria-label="Очистить"><Icon name="x" size={16} /></button>}
                </label>
              </div>
              <div className="cp-list" role="listbox">
                {!q && (
                  <button type="button" role="option" aria-selected={!value} className={`cp-row ${!value ? 'on' : ''}`} onClick={() => { onChange(''); done() }}>
                    <Mark id="" /><span className="cp-txt"><b>{empty}</b></span>{!value && <Icon name="check" size={18} className="cp-ok" />}
                  </button>
                )}
                {list.map((c) => (
                  <button type="button" role="option" aria-selected={c.id === value} key={c.id} className={`cp-row ${c.id === value ? 'on' : ''}`} onClick={() => { onChange(c.id); done() }}>
                    <Mark id={c.id} />
                    <span className="cp-txt"><b>{c.name}</b>{c.cap && <small>{c.cap}</small>}</span>
                    {c.id === value && <Icon name="check" size={18} className="cp-ok" />}
                  </button>
                ))}
                {!list.length && <p className="cp-none">Ничего не найдено</p>}
              </div>
            </div>
          )}
        </Sheet>
      )}
    </div>
  )
}
