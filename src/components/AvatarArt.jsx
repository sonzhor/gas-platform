// Собственный стиль аватаров GAS: круглый «геонавт» собирается из частей. Хранится строкой av:12345678
// порядок цифр: кожа, причёска, цвет волос, глаза, рот, аксессуар, фон, одежда
// Новые варианты только дописываются в конец списков — так уже сохранённые аватары не меняются.
export const SKIN = ['#ffe0c7', '#f6c9a3', '#e2a979', '#c68642', '#8d5524', '#5c3a21', '#fde7d9', '#a9714b']
export const HAIR = ['#2b2118', '#5b3a1e', '#a0561c', '#d4a72c', '#a5321f', '#4b5563', '#e6d3a3', '#8b5cf6']
export const BG = ['#16a34a', '#0ea5e9', '#6366f1', '#a855f7', '#ec4899', '#f97316', '#14b8a6', '#475569', '#eab308', '#ef4444']
export const CLOTH = ['#1e3a8a', '#be123c', '#065f46', '#7c3aed', '#b45309', '#0f172a', '#0e7490', '#ea580c']

// Слоты строки av: (индекс = позиция цифры). Первые 8 — как раньше, остальные необязательные: у старых аватаров их нет (= 0).
// kind: color — варианты показываются кружками, shape — крупным планом нужной части; view — область SVG для миниатюры (квадрат)
export const SLOTS = [
  { i: 0, label: 'Кожа', n: 8, kind: 'color', colors: SKIN },
  { i: 1, label: 'Причёска', n: 10, kind: 'shape', view: '4 0 92 92' },
  { i: 2, label: 'Цвет волос', n: 8, kind: 'color', colors: HAIR },
  { i: 3, label: 'Глаза', n: 6, kind: 'shape', view: '26 30 48 48', bare: true },
  { i: 4, label: 'Рот', n: 6, kind: 'shape', view: '26 38 48 48' },
  { i: 5, label: 'Аксессуар', n: 8, kind: 'shape', view: '4 0 92 92' },
  { i: 6, label: 'Фон', n: 10, kind: 'color', colors: BG },
  { i: 7, label: 'Цвет одежды', n: 8, kind: 'color', colors: CLOTH },
  { i: 8, label: 'Борода', n: 5, kind: 'shape', view: '22 36 56 56' },
  { i: 9, label: 'Детали лица', n: 6, kind: 'shape', view: '22 30 56 56' },
  { i: 10, label: 'Брови', n: 4, kind: 'shape', view: '26 28 48 48', bare: true },
  { i: 11, label: 'Фасон одежды', n: 5, kind: 'shape', view: '8 16 84 84' },
]
// Вкладки конструктора: в каждой — несколько рядов вариантов
export const GROUPS = [
  { label: 'Готовые', presets: true },
  { label: 'Лицо', slots: [0, 3, 10, 4, 9] },
  { label: 'Волосы', slots: [1, 2, 8] },
  { label: 'Стиль', slots: [5, 11, 7, 6] },
]
const SIZES = SLOTS.map((x) => x.n)
export const parseAv = (v) => {
  if (!/^av:\d{8,12}$/.test(v || '')) return null
  const d = v.slice(3).split('').map(Number)
  return SIZES.map((n, i) => Math.min(d[i] ?? 0, n - 1))
}
export const encodeAv = (a) => `av:${a.join('')}`
// Готовые аватары: [кожа, причёска, цвет волос, глаза, рот, аксессуар, фон, цвет одежды, борода, детали, брови, фасон]
export const PRESETS = [
  [1, 6, 1, 2, 0, 0, 0, 2, 0, 1, 0, 1], [3, 2, 0, 5, 5, 7, 4, 3, 0, 0, 0, 0], [5, 3, 0, 0, 0, 0, 5, 1, 0, 0, 1, 2],
  [0, 4, 3, 2, 1, 1, 2, 0, 0, 4, 2, 0], [2, 9, 2, 0, 4, 2, 7, 5, 3, 0, 1, 3], [4, 8, 0, 5, 0, 4, 1, 6, 0, 0, 0, 4],
  [6, 7, 6, 0, 0, 0, 3, 3, 0, 2, 3, 1], [7, 1, 5, 1, 0, 6, 6, 4, 2, 0, 1, 0], [1, 5, 4, 3, 2, 3, 9, 7, 1, 0, 2, 2],
  [3, 0, 0, 0, 1, 2, 0, 1, 3, 0, 1, 0], [0, 2, 7, 5, 5, 7, 4, 2, 0, 5, 0, 3], [2, 6, 0, 4, 4, 0, 2, 5, 4, 3, 2, 1],
].map((x) => encodeAv(x))
// Случайный аватар: без аксессуара, бороды и деталей в большинстве случаев, чтобы выглядел аккуратно
export const randomAv = () => {
  const a = SIZES.map((n) => Math.floor(Math.random() * n))
  if (Math.random() < 0.5) a[5] = 0
  if (Math.random() < 0.7) a[8] = 0
  if (Math.random() < 0.6) a[9] = 0
  return encodeAv(a)
}
export const avBg = (v) => { const c = parseAv(v); return c ? BG[c[6]] : null }

const ink = '#1f2937'
export function AvatarArt({ cfg, view = '0 0 100 100', plain = false }) {
  const [s, h, r, e, m, a, b, c, bd = 0, fx = 0, br = 0, cs = 0] = cfg
  const skin = SKIN[s], hair = HAIR[r], cloth = CLOTH[c]
  const stroke = { stroke: ink, strokeWidth: 2.4, strokeLinecap: 'round', fill: 'none' }
  const shine = <path d="M37 27Q43 22.5 52 22.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" fill="none" opacity=".28" />
  const eyes = [
    <g key="e"><circle cx="42" cy="46" r="2.6" fill={ink} /><circle cx="58" cy="46" r="2.6" fill={ink} /></g>,
    <g key="e"><path d="M38.5 47.5Q42 42.5 45.5 47.5" {...stroke} /><path d="M54.5 47.5Q58 42.5 61.5 47.5" {...stroke} /></g>,
    <g key="e"><circle cx="42" cy="46" r="4" fill="#fff" /><circle cx="58" cy="46" r="4" fill="#fff" /><circle cx="43" cy="46.5" r="2.2" fill={ink} /><circle cx="59" cy="46.5" r="2.2" fill={ink} /></g>,
    <g key="e"><path d="M38.5 46.5H45.5M54.5 46.5H61.5" {...stroke} /></g>,
    <g key="e"><circle cx="42" cy="46" r="2.6" fill={ink} /><path d="M54.5 47.5Q58 42.5 61.5 47.5" {...stroke} /></g>,
    <g key="e"><circle cx="42" cy="46" r="3.6" fill={ink} /><circle cx="58" cy="46" r="3.6" fill={ink} /><circle cx="43.2" cy="44.6" r="1.2" fill="#fff" /><circle cx="59.2" cy="44.6" r="1.2" fill="#fff" /></g>,
  ][e]
  const mouth = [
    <path key="m" d="M43 56Q50 62 57 56" {...stroke} strokeWidth="2.2" />,
    <path key="m" d="M42.5 55Q50 67 57.5 55Z" fill="#7c2d12" />,
    <path key="m" d="M45 58H55" {...stroke} strokeWidth="2.2" />,
    <ellipse key="m" cx="50" cy="58" rx="3" ry="3.6" fill="#7c2d12" />,
    <path key="m" d="M44 58Q50 60.5 57 54.5" {...stroke} strokeWidth="2.2" />,
    <g key="m"><path d="M46.5 58.5Q50 67 53.5 58.5Z" fill="#fb7185" /><path d="M43 56Q50 62 57 56" {...stroke} strokeWidth="2.2" /></g>,
  ][m]
  const front = [
    null,
    <g key="h"><path d="M28 45Q28 21 50 21Q72 21 72 45Q64 33 50 33Q36 33 28 45Z" fill={hair} />{shine}</g>,
    <g key="h"><path d="M28 47Q28 21 50 21Q72 21 72 47Q66 32 50 32Q34 32 28 47Z" fill={hair} />{shine}</g>,
    <g key="h" fill={hair}>{[[34, 29, 9], [46, 22, 10], [58, 22, 10], [68, 30, 9], [28, 41, 7], [72, 41, 7]].map(([x, y, q]) => <circle key={x + y} cx={x} cy={y} r={q} />)}</g>,
    <g key="h" fill={hair}><circle cx="50" cy="14" r="9" /><path d="M28 45Q28 21 50 21Q72 21 72 45Q64 33 50 33Q36 33 28 45Z" />{shine}</g>,
    <path key="h" d="M28 45L30 24L38 32L44 17L50 30L56 17L62 32L70 24L72 45Q64 34 50 34Q36 34 28 45Z" fill={hair} />,
    <g key="h"><path d="M27 46Q22 24 46 17Q60 13 70 22Q77 31 73 46Q69 35 57 33Q43 31 36 38Q31 41 27 46Z" fill={hair} />{shine}</g>,
    <g key="h"><path d="M27 47Q27 21 50 21Q73 21 73 47Q71 33 56 31Q51 40 44 31Q29 33 27 47Z" fill={hair} />{shine}</g>,
    <path key="h" d="M30 43Q30 28 50 28Q70 28 70 43Q62 35 50 35Q38 35 30 43Z" fill={hair} />,
    <path key="h" d="M29 42Q30 25 50 25Q70 25 71 42Q64 36 50 36Q36 36 29 42Z" fill={hair} opacity=".92" />,
  ][h]
  const acc = [
    null,
    <g key="a" {...stroke} strokeWidth="2"><circle cx="42" cy="46" r="6.4" /><circle cx="58" cy="46" r="6.4" /><path d="M48.4 46H51.6" /></g>,
    <g key="a"><rect x="34.5" y="41" width="14" height="9.5" rx="4.5" fill="#111827" /><rect x="51.5" y="41" width="14" height="9.5" rx="4.5" fill="#111827" /><path d="M48.5 44H51.5" stroke="#111827" strokeWidth="2" /><path d="M37 43.5H42" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity=".35" /></g>,
    <g key="a"><ellipse cx="50" cy="33" rx="33" ry="8" fill="#c9a66b" /><path d="M32 33Q32 11 50 11Q68 11 68 33Z" fill="#dcbb83" /><rect x="32" y="26" width="36" height="5.5" fill="#8a5a2b" /></g>,
    <g key="a"><path d="M27 49Q26 20 50 20Q74 20 73 49" {...stroke} stroke={ink} strokeWidth="4" /><rect x="21.5" y="43" width="9" height="16" rx="4" fill={ink} /><rect x="69.5" y="43" width="9" height="16" rx="4" fill={ink} /><rect x="24" y="46" width="4" height="10" rx="2" fill="#38bdf8" /><rect x="72" y="46" width="4" height="10" rx="2" fill="#38bdf8" /></g>,
    null,
    <g key="a"><path d="M29 38Q30 15 50 15Q70 15 71 38Z" fill="#ef4444" /><path d="M29 38Q50 33 71 38Q71 41 50 41Q29 41 29 38Z" fill="#b91c1c" /><path d="M64 36H86Q86 42 68 42Z" fill="#b91c1c" /><circle cx="50" cy="14.5" r="2.6" fill="#b91c1c" /></g>,
    <g key="a"><path d="M27.5 41Q50 21 72.5 41" fill="none" stroke="#ec4899" strokeWidth="5.5" strokeLinecap="round" /><path d="M31 36Q50 22 69 36" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity=".35" /></g>,
  ][a]
  // борода рисуется под ртом и глазами, цвет — как у волос
  const beard = [
    null,
    <path key="b" d="M40.5 55Q45.5 51.5 50 54Q54.5 51.5 59.5 55Q54 58 50 56Q46 58 40.5 55Z" fill={hair} />,
    <path key="b" d="M32 53Q34 68 50 70Q66 68 68 53Q64 64 50 64Q36 64 32 53Z" fill={hair} opacity=".3" />,
    <path key="b" d="M29 51Q29 75 50 77Q71 75 71 51Q66 62 59 59.5Q50 63.5 41 59.5Q34 62 29 51Z" fill={hair} />,
    <path key="b" d="M43.5 60Q50 58.5 56.5 60Q58 70 50 72.5Q42 70 43.5 60Z" fill={hair} />,
  ][bd]
  // детали лица: веснушки, родинка, пластырь, звёздочка, сердце на щеке
  const face = [
    null,
    <g key="f" fill="#a0522d" opacity=".55">{[[39.5, 52], [43, 54.5], [37.5, 55.5], [60.5, 52], [57, 54.5], [62.5, 55.5]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1" />)}</g>,
    <circle key="f" cx="60.5" cy="57" r="1.4" fill="#5b3a1e" />,
    <g key="f" transform="rotate(-22 38 54)"><rect x="31.5" y="51.6" width="13" height="5" rx="2.5" fill="#f3cfa6" stroke="#d6a074" strokeWidth=".6" /><rect x="36.2" y="51.6" width="3.6" height="5" fill="#e3b487" /></g>,
    <path key="f" d="M62 49.4l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4z" fill="#fbbf24" stroke="#d97706" strokeWidth=".5" strokeLinejoin="round" />,
    <path key="f" d="M62.5 58.4c-4.2-2.6-4.6-5.4-2.6-6.5 1.4-.8 2.4 0 2.6.9.2-.9 1.2-1.7 2.6-.9 2 1.1 1.6 3.9-2.6 6.5z" fill="#ef4444" />,
  ][fx]
  const browY = [0, -.6, -2.4, 0][br]
  const brows = br === 3 || a === 1 || a === 2 ? null : (
    <g stroke={ink} strokeLinecap="round" fill="none" opacity={br === 1 ? .78 : .42} strokeWidth={br === 1 ? 3 : 1.8}>
      <path d={`M37.5 ${39.8 + browY}Q42 ${37.4 + browY} 46 ${39 + browY}`} /><path d={`M54 ${39 + browY}Q58 ${37.4 + browY} 62.5 ${39.8 + browY}`} />
    </g>
  )
  // фасон одежды: 0 футболка, 1 худи, 2 рубашка с воротником, 3 водолазка, 4 скафандр
  const body = cs === 4 ? '#e8eef5' : cloth
  const outfit = [
    <path key="o" d="M39 69.5Q50 81 61 69.5L56.5 67.5Q50 74 43.5 67.5Z" fill="#fff" opacity=".22" />,
    <g key="o"><path d="M33 69Q50 87 67 69" fill="none" stroke="#000" strokeOpacity=".22" strokeWidth="5" strokeLinecap="round" /><path d="M33 68.2Q50 85.5 67 68.2" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="2" strokeLinecap="round" /><path d="M45 79V90M55 79V90" stroke="#fff" strokeOpacity=".75" strokeWidth="2" strokeLinecap="round" /></g>,
    <g key="o"><path d="M50 81L37.5 68.5L44.5 65.5L50 73Z" fill="#fff" /><path d="M50 81L62.5 68.5L55.5 65.5L50 73Z" fill="#f1f5f9" /><circle cx="50" cy="86" r="1.3" fill="#fff" opacity=".8" /><circle cx="50" cy="93" r="1.3" fill="#fff" opacity=".8" /></g>,
    null,
    <g key="o"><rect x="40" y="62" width="20" height="9" rx="4.5" fill="none" stroke={cloth} strokeWidth="3.4" /><circle cx="68" cy="84" r="5" fill={cloth} /><path d="M65.8 84.2l1.6 1.7 3-3.4" stroke="#fff" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>,
  ][cs]
  return (
    <svg viewBox={view} role="img" aria-label="Аватар">
      {plain
        ? <rect width="100" height="100" style={{ fill: 'var(--ab-n, #e7eee8)' }} />
        : <><rect width="100" height="100" fill={BG[b]} /><circle cx="84" cy="16" r="30" fill="#fff" opacity=".12" /><circle cx="12" cy="90" r="20" fill="#000" opacity=".07" /></>}
      {h === 2 && <path d="M26 46Q26 20 50 20Q74 20 74 46L77 80L23 80Z" fill={hair} />}
      {h === 7 && <path d="M25 48Q24 20 50 20Q76 20 75 48Q77 67 70 71L30 71Q23 67 25 48Z" fill={hair} />}
      {h === 8 && <circle cx="50" cy="36" r="30" fill={hair} />}
      <path d="M10 102Q13 70 50 68Q87 70 90 102Z" fill={body} />
      {outfit}
      {a === 5 && <g><circle cx="50" cy="87" r="7.5" fill="#fff" /><path d="M50 80.5L53.2 87L50 93.5L46.8 87Z" fill="#ef4444" /></g>}
      <rect x="43" y="58" width="14" height="14" rx="5" fill={skin} /><path d="M43 66Q50 72 57 66V62H43Z" fill="#000" opacity=".1" />
      {cs === 3 && <path d="M41.5 66Q50 74 58.5 66V71Q50 77.5 41.5 71Z" fill={cloth} />}
      {cs === 3 && <path d="M41.5 69.5Q50 76 58.5 69.5" stroke="#000" strokeOpacity=".15" strokeWidth="1.2" fill="none" />}
      <circle cx="28.5" cy="48" r="4.2" fill={skin} /><circle cx="71.5" cy="48" r="4.2" fill={skin} />
      <circle cx="28.5" cy="48" r="2" fill="#000" opacity=".07" /><circle cx="71.5" cy="48" r="2" fill="#000" opacity=".07" />
      <circle cx="50" cy="46" r="22" fill={skin} />
      <path d="M32 56Q34 66 50 68Q66 66 68 56Q64 70 50 70Q36 70 32 56Z" fill="#000" opacity=".06" />
      <circle cx="37.5" cy="54" r="3.4" fill="#ff7a8a" opacity=".3" /><circle cx="62.5" cy="54" r="3.4" fill="#ff7a8a" opacity=".3" />
      <path d="M49 49.5Q51.5 52.5 49.5 54" stroke="#000" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity=".16" />
      {face}{brows}{beard}{eyes}{mouth}{front}{acc}
    </svg>
  )
}
