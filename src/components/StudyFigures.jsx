import { useState } from 'react'
import { getLang, tr } from '../lib/i18n'
import { bearingName, gridPoint, groundKm, localClock } from '../lib/study'

const ink = 'var(--text)'
const muted = 'var(--muted)'
const teal = 'var(--diagram-green)'
const blue = 'var(--diagram-blue)'
const gold = 'var(--diagram-gold)'

function Panel({ name, children, controls, caption }) {
  return (
    <figure className="study-figure" aria-label={tr(name)}>
      <svg viewBox="0 0 320 160" role="img" aria-label={tr(name)} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
      {controls}
      {caption && <figcaption aria-live="polite">{caption}</figcaption>}
    </figure>
  )
}

const Label = ({ x, y, color = ink, size = 12, anchor = 'middle', children }) =>
  <text x={x} y={y} fill={color} textAnchor={anchor} fontSize={size} fontWeight="750">{children}</text>

function Switch({ name, choices, value, change }) {
  return <div className="study-choices" role="group" aria-label={tr(name)}>
    {choices.map((label, i) => (
      <button type="button" key={label} aria-pressed={value === i} onClick={() => change(i)}>{tr(label)}</button>
    ))}
  </div>
}

function Range({ name, min = 0, max, step = 1, value, change, display }) {
  return (
    <label className="study-range">
      <span>{tr(name)}</span>
      <input type="range" aria-label={tr(name)} aria-valuetext={String(display)} min={min} max={max} step={step} value={value} onChange={e => change(Number(e.target.value))} />
      <b>{display}</b>
    </label>
  )
}

// Сравнение двух сечений. Шкала для радиусов остаётся постоянной.
function EarthShape() {
  const [mode, setMode] = useState(0)
  const ry = mode ? 64 * 6357 / 6378 : 52
  return <Panel name="Радиусы Земли" controls={
    <Switch name="Сплюснутость" choices={['Разница увеличена', 'В масштабе']} value={mode} change={setMode} />
  }>
    <circle cx="88" cy="80" r="64" stroke={muted} strokeDasharray="3 5" strokeWidth="1.2" />
    <ellipse className="shape-section" cx="88" cy="80" rx="64" ry={ry} fill="var(--diagram-fill)" stroke={teal} strokeWidth="1.6" />
    <path d="M88 80H152" stroke={teal} strokeWidth="2.4" />
    <line className="shape-section" x1="88" y1="80" x2="88" y2={80 - ry} stroke={blue} strokeWidth="2.4" />
    <circle cx="88" cy="80" r="3.5" fill={ink} />
    <circle cx="152" cy="80" r="3.5" fill={teal} />
    <circle className="shape-section" cx="88" cy={80 - ry} r="3.5" fill={blue} />
    {[[blue, 'К полюсу', 6357], [teal, 'К экватору', 6378]].map(([color, label, km], i) =>
      <g key={label} transform={`translate(177 ${37 + i * 58})`}>
        <path stroke={color} strokeWidth="3" d="M0 0V30" />
        <Label x="12" y="8" anchor="start" color={color}>{tr(label)}</Label>
        <Label x="12" y="30" anchor="start" size="17">{km} {tr('км')}</Label>
      </g>)}
  </Panel>
}

function Seasons() {
  const [month, setMonth] = useState(0)
  const earth = month ? 236 : 84
  const sun = 320 - earth
  return <Panel name="Наклон оси и сезоны" controls={
    <Switch name="Месяц" choices={['Июнь', 'Декабрь']} value={month} change={setMonth} />
  } caption={tr(month ? 'На севере зима, на юге лето.' : 'На севере лето, на юге зима.')}>
    <g key={month} className="study-change">
      <g transform={`translate(${sun} 80)`} stroke={gold} strokeWidth="2">
        <circle r="24" fill="#ffd46c" />
        {Array.from({ length: 12 }, (_, i) => <path key={i} transform={`rotate(${30 * i})`} d="M30 0h6" />)}
      </g>
      {[60, 80, 100].map(y => <path key={y} transform={`translate(168 ${y}) scale(${month ? 1 : -1} 1)`} d="M-23 0H23 M17 -4L23 0L17 4" stroke={gold} strokeWidth="1.6" />)}
      <g transform={`translate(${earth} 80)`}>
        <circle r="51" fill="#bce6fc" />
        <path d={`M0 -51 A51 51 0 0 ${month ? 1 : 0} 0 51Z`} fill="#4576ac" />
        <path d="M0 -73V-22" stroke={muted} strokeDasharray="3 4" />
        <path d="M0 -39 A39 39 0 0 1 15.55 -35.76" stroke="#193c64" strokeWidth="2" />
        <g transform="rotate(23.5)">
          <path d="M0 -66V66" stroke="#193c64" strokeWidth="2.2" />
          <path d="M-51 0H51" stroke="#193c64" strokeWidth="1.4" strokeDasharray="4 4" />
          <circle cy="-66" r="3.5" fill={blue} />
        </g>
        <Label x="-23" y="-54" size="11">23,5°</Label>
        <Label x="33" y="-66">{tr('Север')}</Label>
        <Label x="-30" y="76">{tr('Юг')}</Label>
      </g>
    </g>
  </Panel>
}

function EarthLines() {
  const [idx, setIdx] = useState(0)
  const lat = [0, 23.5, 66.5][idx]
  return <Panel name="Главные линии глобуса" controls={
    <Switch name="Параллели" choices={['Экватор', 'Тропики', 'Полярные круги']} value={idx} change={setIdx} />
  }>
    <circle cx="160" cy="80" r="72" fill="var(--diagram-fill)" stroke={teal} strokeWidth="1.4" />
    {[-66.5, -23.5, 0, 23.5, 66.5].map(v => {
      const rad = v * Math.PI / 180, x = 72 * Math.cos(rad), y = 80 - 72 * Math.sin(rad)
      const selected = Math.abs(v) === lat
      return <g key={v}>
        <path d={`M${160 - x} ${y} h${x * 2}`} stroke={selected ? blue : teal} strokeWidth={selected ? 3 : 1.2} strokeDasharray={selected ? '' : '4 3'} />
        <Label x="242" y={y + 4} anchor="start" color={selected ? blue : muted} size="11">{degrees(v)}</Label>
      </g>
    })}
    <Label x="76" y="44" anchor="end">{tr('Север')}</Label>
    <Label x="76" y="122" anchor="end">{tr('Юг')}</Label>
  </Panel>
}

const degrees = (v, lon = false) => {
  if (!v) return '0°'
  const unit = lon ? v < 0 ? 'з. д.' : 'в. д.' : v < 0 ? 'ю. ш.' : 'с. ш.'
  return `${Math.abs(v).toLocaleString(getLang())}° ${tr(unit)}`
}

// Точка A в задании фиксирована. В конспекте ученик двигает её сам.
export function CoordinateGrid({ fixed = false }) {
  const [lat, setLat] = useState(30)
  const [lon, setLon] = useState(30)
  const { x, y } = gridPoint(lat, lon)
  const steps = [-60, -30, 0, 30, 60]
  return <Panel name="Широта и долгота" controls={!fixed && <>
    <Range name="Широта" min={-60} max={60} step={5} value={lat} change={setLat} display={degrees(lat)} />
    <Range name="Долгота" min={-60} max={60} step={5} value={lon} change={setLon} display={degrees(lon, true)} />
  </>}>
    {steps.map(v => {
      const pt = gridPoint(v, v)
      return <g key={v}>
        <path d={`M52 ${pt.y}H268 M${pt.x} 20V140`} stroke={v ? 'var(--diagram-line)' : muted} strokeWidth={v ? 1 : 1.4} />
        <Label x="47" y={pt.y + 3} anchor="end" size="9.5">{degrees(v)}</Label>
        <Label x={pt.x} y="154" size="9.5">{degrees(v, true)}</Label>
      </g>
    })}
    <path d={`M52 ${y}H${x}V140`} stroke={blue} strokeWidth="1.7" strokeDasharray="4 4" />
    <circle cx={x} cy={y} r="5.5" fill={blue} stroke="var(--card)" strokeWidth="2" />
    <Label x={x+12} y={y-7} color={blue} size="13">A</Label>
  </Panel>
}

function Compass() {
  const [angle, setAngle] = useState(45)
  const rad = angle * Math.PI / 180
  return <Panel name="Стороны света и азимут" controls={
    <Range name="Азимут" max={315} step={45} value={angle} change={setAngle} display={angle+'°'} />
  }>
    <g transform="translate(84 80)">
      <circle r="56" fill="var(--diagram-fill)" />
      {Array.from({length: 24}, (_, i) => <path key={i} transform={`rotate(${i*15})`} stroke={muted} d={i % 3 ? 'M0 -54v3' : 'M0 -56v8'} />)}
      {angle > 0 && <path d={`M0 -35A35 35 0 ${angle > 180 ? 1 : 0} 1 ${35*Math.sin(rad)} ${-35*Math.cos(rad)}`} stroke={blue} strokeWidth="2" strokeDasharray="2 4" />}
      <path style={{ transform: `rotate(${angle}deg)` }} className="direction-arrow" d="M0 -48L6 6 0 3 -6 6Z" fill={blue} />
      <circle r="4" fill={ink} />
      {[[0, -63, 'С'], [67, 4, 'В'], [0, 74, 'Ю'], [-67, 4, 'З']].map(([x,y,t]) => <Label x={x} y={y} key={t}>{tr(t)}</Label>)}
    </g>
    <Label x="234" y="76" color={blue} size="24">{angle}°</Label>
    <Label x="234" y="98">{tr(bearingName(angle))}</Label>
  </Panel>
}

function MapScale() {
  const [cm, setCm] = useState(4)
  const [idx, setIdx] = useState(0)
  const denom = [50000, 100000, 200000][idx]
  return <Panel name="Масштаб" controls={<>
    <Switch name="Масштаб" choices={['1 : 50 000', '1 : 100 000', '1 : 200 000']} value={idx} change={setIdx} />
    <Range name="На карте" min={1} max={8} value={cm} change={setCm} display={`${cm} ${tr('см')}`} />
  </>}>
    <Label x="160" y="29" color={muted}>{tr('На местности')}</Label>
    <Label x="160" y="58" size="23" color={teal}>{groundKm(cm, denom).toLocaleString(getLang())} {tr('км')}</Label>
    <path d={`M32 94 H${32 + 32*cm}`} stroke={blue} strokeWidth="3" />
    {[0,cm].map((v,i) => <g key={i}>
      <circle cx={32+32*v} cy="94" r="5" fill={blue} />
      <Label x={32+32*v} y="82" color={blue}>{i ? 'B' : 'A'}</Label>
    </g>)}
    <path d="M32 111H288" stroke={muted} />
    {Array.from({length: 17}, (_, i) => <g key={i}>
      <path d={`M${32+i*16} 111v${i%2 ? 4 : 9}`} stroke={muted} />
      {i % 2 === 0 && <Label x={32+i*16} y="135" size="11">{i/2}</Label>}
    </g>)}
  </Panel>
}

function TimeZones() {
  const [time, setTime] = useState(19)
  const [offset, setOffset] = useState(5)
  const { time: result, day } = localClock(time, offset)
  const zone = 'UTC' + (offset > 0 ? '+' : '') + offset
  return <Panel name="Часовые пояса" controls={<>
    <Range name="UTC" max={23} value={time} change={setTime} display={localClock(time, 0).time} />
    <Range name="Смещение" min={-12} max={14} value={offset} change={setOffset} display={zone} />
  </>}>
    <path d="M142 80h36m-6-5 6 5-6 5" stroke={muted} strokeWidth="1.8" />
    {[[76,'UTC',localClock(time,0).time,0],[244,zone,result,day]].map(([x,label,t,d]) =>
      <g key={x}>
        <Label x={x} y="46" color={muted}>{label}</Label>
        <Label x={x} y="89" color={x === 76 ? ink : teal} size="29">{t}</Label>
        <Label x={x} y="118" size="11">{tr(['Вчера','Сегодня','Завтра'][d+1])}</Label>
      </g>)}
  </Panel>
}

export const LABS = {
  earthshape: EarthShape, seasons: Seasons, earthlines: EarthLines, grid: CoordinateGrid,
  compass: Compass, scale: MapScale, tzones: TimeZones,
}
