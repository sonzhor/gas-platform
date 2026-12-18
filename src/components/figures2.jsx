// Новые схемы к урокам (тот же стиль, что в figures.jsx: плоские яркие формы, 2–3 подписи).
const FONT = 'Manrope Variable, system-ui, sans-serif'
const INK = '#0f2a3d'
const C = { blue: '#1cb0f6', blueD: '#1899d6', green: '#58cc02', orange: '#ff9600', yellow: '#ffc800', red: '#ff4b4b', brown: '#a5703f', brownD: '#8a5a30', sand: '#ecd29a', sky: '#dff3fd' }
const halo = (c) => (c === '#fff' ? 'rgba(15,42,61,.35)' : c === INK ? 'rgba(255,255,255,.85)' : 'var(--card)')
const T = ({ x, y, s = 12, c = 'var(--text)', a = 'middle', children }) => (
  <text x={x} y={y} style={{ font: `800 ${s}px ${FONT}`, fill: c, textAnchor: a, stroke: halo(c), strokeWidth: 3, strokeLinejoin: 'round', paintOrder: 'stroke' }}>{children}</text>
)
const Svg = ({ label, children }) => <svg viewBox="0 0 240 150" role="img" aria-label={label}>{children}</svg>
const Earth = ({ x, y, r }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={r} fill={C.blue} />
    <path d={`M${-r * .7} ${-r * .15} q${r * .35} ${-r * .7} ${r * .9} ${-r * .35} q${r * .25} ${r * .55} ${-r * .35} ${r * .8} q${-r * .55} ${r * .1} ${-r * .55} ${-r * .45}z`} fill={C.green} />
    <path d={`M${r * .25} ${r * .25} q${r * .4} ${-r * .15} ${r * .45} ${r * .3} q${-r * .2} ${r * .3} ${-r * .45} ${-r * .3}z`} fill={C.green} />
  </g>
)

// Солнечная система в миниатюре: Солнце, орбита, Земля с Луной
const Orbit = () => (
  <Svg label="Земля на орбите">
    <rect x="4" y="4" width="232" height="142" rx="16" fill="#14213d" />
    {[[20, 20], [212, 30], [40, 124], [200, 128], [150, 16], [96, 136], [226, 86]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 1.4 : 2} fill="#fff" opacity=".8" />)}
    <ellipse cx="120" cy="75" rx="88" ry="44" fill="none" stroke="#ffffff" strokeOpacity=".35" strokeWidth="2" strokeDasharray="4 6" />
    <circle cx="120" cy="75" r="24" fill={C.yellow} /><circle cx="120" cy="75" r="31" fill={C.yellow} opacity=".25" />
    <Earth x={200} y={58} r={12} />
    <circle cx="219" cy="44" r="4" fill="#d9dde3" />
    <path d="M147 72 H184" stroke="#fff" strokeWidth="2" strokeDasharray="2 4" />
    <T x="120" y="121" s="11.5" c="#fff">Солнце</T><T x="200" y="88" s="11.5" c="#fff">Земля</T><T x="166" y="66" s="10" c="#fff">≈ 150 млн км</T>
  </Svg>
)

// Вращение Земли: освещённая и тёмная половины
const DayNight = () => (
  <Svg label="Смена дня и ночи">
    <rect x="4" y="4" width="232" height="142" rx="16" fill={C.sky} />
    {[44, 64, 84, 104].map((y) => <path key={y} d={`M18 ${y} H84`} stroke={C.yellow} strokeWidth="4" strokeLinecap="round" />)}
    <circle cx="24" cy="74" r="0" />
    <Earth x={140} y={75} r={46} />
    <path d="M140 29 A46 46 0 0 1 140 121Z" fill="#14213d" opacity=".62" />
    <path d="M98 22 Q140 6 182 22" fill="none" stroke={C.orange} strokeWidth="3.5" strokeLinecap="round" /><path d="M176 14 L184 23 L172 27" fill="none" stroke={C.orange} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    <T x="112" y="80" s="12" c={INK}>День</T><T x="168" y="80" s="12" c="#fff">Ночь</T><T x="52" y="128" s="10.5" c={INK}>свет Солнца</T>
  </Svg>
)

// Океан: острова, пролив, волны
const Ocean = () => (
  <Svg label="Океан и острова">
    <rect x="4" y="4" width="232" height="142" rx="16" fill="#9ed8f7" />
    {[[30, 34], [150, 26], [70, 118], [180, 120], [110, 70]].map(([x, y], i) => <path key={i} d={`M${x} ${y} q6 -6 12 0 q6 6 12 0`} fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".8" />)}
    <path d="M4 100 Q30 84 52 92 Q70 98 74 120 Q64 140 40 146 H20 Q4 146 4 130Z" fill="#9fd36b" />
    <path d="M150 52 Q174 38 196 52 Q206 66 192 80 Q170 90 156 76 Q144 64 150 52Z" fill="#9fd36b" /><path d="M164 58 l8 -10 l8 10z" fill="#6aa83a" />
    <path d="M206 98 q8 -8 16 0 q-2 10 -8 10 q-8 0 -8 -10z" fill="#9fd36b" />
    <path d="M96 52 L120 52 L114 62 L102 62Z" fill={C.red} /><path d="M108 52 V36 L120 48Z" fill="#fff" />
    <T x="176" y="102" s="11.5" c={INK}>Остров</T><T x="70" y="30" s="12" c={INK}>Океан</T>
  </Svg>
)

// Озеро в котловине, в него впадает река
const Lake = () => (
  <Svg label="Озеро и река">
    <rect x="4" y="4" width="232" height="142" rx="16" fill="#cfe9a8" />
    <path d="M4 40 L40 16 L70 40 L104 12 L140 40 V4 H4Z" fill="#a8c98a" opacity=".7" />
    <path d="M30 20 Q60 46 88 50 Q104 58 112 72" fill="none" stroke={C.blue} strokeWidth="7" strokeLinecap="round" />
    <path d="M86 92 Q84 66 120 64 Q170 60 186 84 Q196 112 156 124 Q104 132 90 110Z" fill={C.blue} />
    <path d="M120 86 q8 -6 16 0 q8 6 16 0" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".7" />
    {[[200, 40], [214, 58], [36, 110], [52, 128]].map(([x, y], i) => <g key={i}><rect x={x - 2} y={y} width="4" height="10" fill={C.brownD} /><circle cx={x} cy={y - 4} r="9" fill="#4f9d2c" /></g>)}
    <T x="140" y="106" s="12" c="#fff">Озеро</T><T x="40" y="54" s="11.5" c={INK} a="start">Река</T>
  </Svg>
)

// Пустыня: барханы, солнце, кактус, верблюд
const Desert = () => (
  <Svg label="Пустыня">
    <rect x="4" y="4" width="232" height="142" rx="16" fill="#fde9c2" />
    <circle cx="196" cy="34" r="16" fill={C.yellow} /><circle cx="196" cy="34" r="23" fill={C.yellow} opacity=".25" />
    <path d="M4 104 Q60 70 120 98 Q170 120 236 92 V146 H4Z" fill={C.sand} />
    <path d="M4 124 Q80 100 150 126 Q196 140 236 120 V146 H4Z" fill="#e2bd72" />
    <g fill="#5fae3a"><rect x="40" y="70" width="10" height="38" rx="5" /><rect x="30" y="80" width="8" height="16" rx="4" /><rect x="52" y="76" width="8" height="14" rx="4" /></g>
    <g fill={C.brown}><ellipse cx="160" cy="88" rx="22" ry="11" /><circle cx="152" cy="78" r="7" /><circle cx="168" cy="78" r="7" /><path d="M180 86 Q192 70 194 62 L200 64 Q198 76 186 92Z" /><rect x="144" y="94" width="5" height="18" /><rect x="170" y="94" width="5" height="18" /></g>
    <T x="104" y="136" s="12" c={INK}>Пустыня</T>
  </Svg>
)

// Столица: город с главной звездой на карте
const Capital = () => (
  <Svg label="Столица">
    <rect x="4" y="4" width="232" height="142" rx="16" fill={C.sky} />
    <path d="M18 120 Q40 40 120 30 Q200 40 222 120Z" fill="#cfeab0" />
    <path d="M60 106 Q100 70 150 92 Q190 104 200 118" fill="none" stroke={C.blue} strokeWidth="4" strokeLinecap="round" opacity=".7" />
    <g fill="#7a8ca0">
      <rect x="86" y="70" width="14" height="44" rx="2" /><rect x="102" y="56" width="16" height="58" rx="2" /><rect x="120" y="76" width="12" height="38" rx="2" /><rect x="134" y="64" width="16" height="50" rx="2" />
    </g>
    <path d="M110 56 V40 L118 34 L126 40 V56" fill={C.yellow} /><path d="M118 20 l3 6 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1z" fill={C.red} />
    {[[50, 92], [176, 70], [190, 104]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" fill="#fff" stroke={C.blueD} strokeWidth="2.5" />)}
    <rect x="4" y="114" width="232" height="32" rx="12" fill={C.green} />
    <T x="120" y="138" s="12" c="#10320a">Столица</T>
  </Svg>
)

// Проекция: сетка глобуса переносится на плоскую карту
const Projection = () => (
  <Svg label="Глобус и карта">
    <circle cx="62" cy="72" r="44" fill={C.blue} opacity=".9" />
    {[-30, 0, 30].map((d) => <ellipse key={d} cx="62" cy="72" rx={Math.abs(d) ? 26 : 2} ry="44" fill="none" stroke="#fff" strokeWidth="1.5" opacity=".6" />)}
    {[44, 72, 100].map((y) => <path key={y} d={`M${62 - Math.sqrt(44 ** 2 - (y - 72) ** 2)} ${y} H${62 + Math.sqrt(44 ** 2 - (y - 72) ** 2)}`} stroke="#fff" strokeWidth="1.5" opacity=".6" />)}
    <path d="M40 56 q16 -14 34 -4 q4 14 -14 20 q-16 2 -20 -16z" fill={C.green} />
    <path d="M112 72 H136" stroke={C.orange} strokeWidth="4" strokeLinecap="round" /><path d="M130 64 L140 72 L130 80" fill="none" stroke={C.orange} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="148" y="32" width="80" height="80" rx="8" fill={C.blue} opacity=".9" />
    {[168, 188, 208].map((x) => <path key={x} d={`M${x} 32 V112`} stroke="#fff" strokeWidth="1.5" opacity=".6" />)}
    {[52, 72, 92].map((y) => <path key={y} d={`M148 ${y} H228`} stroke="#fff" strokeWidth="1.5" opacity=".6" />)}
    <path d="M158 44 q26 -10 50 2 q6 20 -20 28 q-24 4 -30 -30z" fill={C.green} />
    <T x="62" y="134" s="11.5">Глобус</T><T x="188" y="134" s="11.5">Карта</T>
  </Svg>
)

export const FIGS2 = { orbit: Orbit, daynight: DayNight, ocean: Ocean, lake: Lake, desert: Desert, capital: Capital, projection: Projection }
