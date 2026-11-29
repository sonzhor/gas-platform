// «Миры» карты уроков: у каждого модуля своя мультяшная местность и декорации по теме.
// Всё нарисовано SVG, внешних картинок нет. Декорации не кликабельны и скрыты от скринридера.

// модуль → мир
export const WORLD_OF = {
  globe: 'space', cart: 'map', atlas: 'map', relief: 'mountains', water: 'ocean', continents: 'ocean', climate: 'sky',
  biomes: 'forest', hazards: 'volcano', regions: 'city', world: 'city', people: 'city', eco: 'eco', kazakhstan: 'steppe', olympiad: 'summit',
}
// мир → декорации по очереди вдоль тропы
const PROPS = {
  space: ['planet', 'star', 'rocket', 'moon', 'satellite', 'comet'],
  map: ['compass', 'chest', 'tent', 'flag', 'pine', 'rock'],
  mountains: ['mountain', 'pine', 'rock', 'bush', 'mountain2', 'pine'],
  ocean: ['island', 'boat', 'fish', 'lighthouse', 'island', 'whale'],
  sky: ['cloud', 'sun', 'rainbow', 'balloon', 'cloud', 'turbine'],
  forest: ['tree', 'pond', 'pine', 'bush', 'house', 'mushroom'],
  volcano: ['volcano', 'rock', 'cactus', 'volcano', 'rock', 'cactus'],
  city: ['house', 'tower', 'tree', 'flag', 'house', 'bush'],
  eco: ['turbine', 'tree', 'pond', 'solar', 'bush', 'turbine'],
  steppe: ['yurt', 'tulip', 'camel', 'mountain', 'yurt', 'eagle'],
  summit: ['trophy', 'crystal', 'mountain', 'star', 'flag', 'crystal'],
}
export const propFor = (world, i) => { const p = PROPS[world] ?? PROPS.forest; return p[i % p.length] }

const Shadow = ({ w = 22 }) => <ellipse cx="40" cy="72" rx={w} ry="5" fill="#000" opacity=".16" />
const S = {
  tree: () => <><Shadow /><rect x="36" y="44" width="8" height="26" rx="3" fill="#8a5a30" /><circle cx="30" cy="40" r="15" fill="#3f9b3a" /><circle cx="50" cy="40" r="15" fill="#3f9b3a" /><circle cx="40" cy="26" r="17" fill="#52b548" /><circle cx="34" cy="21" r="6" fill="#7bd36b" opacity=".7" />{[[30, 34], [48, 30], [42, 44], [54, 44], [26, 46]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill="#ff4b4b" />)}</>,
  pine: () => <><Shadow w={16} /><rect x="37" y="56" width="6" height="14" fill="#8a5a30" /><path d="M40 6 L58 34 H22Z" fill="#2c8f53" /><path d="M40 20 L62 50 H18Z" fill="#279048" /><path d="M40 34 L64 62 H16Z" fill="#1f7a3d" /><path d="M40 6 L48 18 L40 16Z" fill="#fff" opacity=".35" /></>,
  bush: () => <><Shadow w={20} /><circle cx="28" cy="58" r="12" fill="#3f9b3a" /><circle cx="52" cy="58" r="12" fill="#3f9b3a" /><circle cx="40" cy="50" r="14" fill="#52b548" />{[[30, 52], [46, 46], [52, 58]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="3.4" fill="#fff" /><circle cx={x} cy={y} r="1.4" fill="#ffc800" /></g>)}</>,
  pond: () => <><ellipse cx="40" cy="54" rx="34" ry="18" fill="#2e86c1" /><ellipse cx="40" cy="52" rx="30" ry="15" fill="#46a8e8" /><path d="M22 52 a8 5 0 1 0 12 -3 l-6 3z" fill="#5cbf4a" /><path d="M46 58 a7 4 0 1 0 11 -3 l-5 3z" fill="#5cbf4a" /><circle cx="50" cy="48" r="4" fill="#ff6fa8" /><circle cx="50" cy="48" r="1.6" fill="#ffd34d" /><path d="M14 46 q6 -6 10 0" stroke="#fff" strokeWidth="2" fill="none" opacity=".7" /><ellipse cx="68" cy="58" rx="6" ry="4" fill="#9aa7b0" /></>,
  rock: () => <><Shadow w={18} /><path d="M20 70 L24 50 L38 40 L54 44 L62 60 L58 70Z" fill="#8c98a3" /><path d="M24 50 L38 40 L44 52 L30 58Z" fill="#b3bdc6" /><path d="M44 52 L54 44 L62 60Z" fill="#76828d" /></>,
  mountain: () => <><Shadow w={30} /><path d="M6 72 L40 10 L74 72Z" fill="#9b7a5a" /><path d="M40 10 L74 72 H52Z" fill="#7d5f43" /><path d="M28 32 L40 10 L52 32 L46 28 L40 36 L34 28Z" fill="#fff" /></>,
  mountain2: () => <><Shadow w={30} /><path d="M2 72 L28 30 L54 72Z" fill="#8a9aa8" /><path d="M30 72 L54 22 L78 72Z" fill="#a3b1bd" /><path d="M54 22 L78 72 H64Z" fill="#8494a2" /><path d="M46 38 L54 22 L62 38 L57 35 L54 41 L51 35Z" fill="#fff" /><path d="M22 40 L28 30 L34 40 L28 38Z" fill="#fff" /></>,
  house: () => <><Shadow w={24} /><rect x="18" y="38" width="44" height="32" rx="3" fill="#f2c98f" /><path d="M12 40 L40 14 L68 40Z" fill="#d65a42" /><path d="M40 14 L68 40 H58Z" fill="#b8472f" /><rect x="52" y="18" width="7" height="14" fill="#8a5a30" /><rect x="34" y="50" width="12" height="20" rx="2" fill="#8a5a30" /><rect x="22" y="46" width="9" height="9" rx="1.5" fill="#bfe6fb" /><rect x="50" y="46" width="9" height="9" rx="1.5" fill="#bfe6fb" /></>,
  tower: () => <><Shadow w={16} /><rect x="26" y="12" width="28" height="58" rx="3" fill="#7f93a8" /><rect x="26" y="12" width="9" height="58" fill="#94a8bc" />{[18, 28, 38, 48, 58].map((y) => [30, 40, 47].map((x) => <rect key={`${x}${y}`} x={x} y={y} width="5" height="6" rx="1" fill={(x + y) % 3 ? '#ffe08a' : '#cfe8f7'} />))}<rect x="38" y="4" width="4" height="9" fill="#5e6f80" /></>,
  flag: () => <><Shadow w={10} /><rect x="30" y="8" width="4" height="64" rx="2" fill="#8a5a30" /><path className="w-wave" d="M34 10 Q46 6 58 12 Q50 18 60 26 Q46 30 34 26Z" fill="#ff4b4b" /><circle cx="32" cy="8" r="4" fill="#ffc800" /></>,
  yurt: () => <><Shadow w={26} /><path d="M12 70 V50 H68 V70Z" fill="#fbf3e2" /><path d="M12 54 H68" stroke="#1cb0f6" strokeWidth="4" />{[18, 28, 38, 48, 58].map((x) => <path key={x} d={`M${x} 52 l4 -3 l4 3 l-4 3z`} fill="#ff9600" />)}<path d="M8 50 Q40 8 72 50Z" fill="#fffaf0" /><path d="M8 50 Q40 8 72 50" fill="none" stroke="#d65a42" strokeWidth="3.5" /><circle cx="40" cy="24" r="5" fill="none" stroke="#8a5a30" strokeWidth="2.5" /><path d="M33 70 V58 Q40 52 47 58 V70Z" fill="#c0392b" /></>,
  tulip: () => <><Shadow w={20} />{[[24, 46, '#ff4b4b'], [40, 38, '#ffb020'], [56, 46, '#ff4b4b']].map(([x, y, c], i) => <g key={i}><path d={`M${x} ${y + 6} V70`} stroke="#3f9b3a" strokeWidth="3" /><path d={`M${x} ${y + 30} q-8 -6 -6 -14`} stroke="#3f9b3a" strokeWidth="3" fill="none" /><path d={`M${x - 7} ${y} Q${x - 8} ${y + 12} ${x} ${y + 12} Q${x + 8} ${y + 12} ${x + 7} ${y} L${x + 3} ${y + 4} L${x} ${y - 2} L${x - 3} ${y + 4}Z`} fill={c} /></g>)}</>,
  camel: () => <><Shadow w={22} /><g fill="#c98a4b"><ellipse cx="38" cy="44" rx="20" ry="11" /><circle cx="30" cy="34" r="8" /><circle cx="44" cy="34" r="8" /><path d="M54 42 Q64 30 62 18 L68 18 Q72 32 60 48Z" /><ellipse cx="66" cy="18" rx="6" ry="4" /><rect x="22" y="50" width="5" height="20" rx="2" /><rect x="30" y="50" width="5" height="20" rx="2" /><rect x="42" y="50" width="5" height="20" rx="2" /><rect x="50" y="50" width="5" height="20" rx="2" /></g><circle cx="68" cy="17" r="1.4" fill="#3b2a1a" /></>,
  eagle: () => <><g className="w-soar"><path d="M8 34 Q24 22 40 34 Q56 22 72 34 Q56 30 40 40 Q24 30 8 34Z" fill="#8a5a30" /><circle cx="40" cy="34" r="5" fill="#f5e6c8" /><path d="M40 36 l3 3 h-6z" fill="#ffb020" /></g><circle cx="40" cy="62" r="0" /></>,
  cactus: () => <><Shadow w={14} /><rect x="34" y="20" width="12" height="50" rx="6" fill="#4fae3a" /><path d="M34 44 H24 V30" stroke="#4fae3a" strokeWidth="9" strokeLinecap="round" fill="none" /><path d="M46 38 H56 V26" stroke="#4fae3a" strokeWidth="9" strokeLinecap="round" fill="none" /><circle cx="40" cy="18" r="4" fill="#ff6fa8" /></>,
  volcano: () => <><Shadow w={30} /><g className="w-smoke"><circle cx="40" cy="10" r="7" fill="#c9ccd1" /><circle cx="48" cy="6" r="5" fill="#dfe2e6" /></g><path d="M4 72 L30 24 H50 L76 72Z" fill="#7a5640" /><path d="M50 24 L76 72 H60Z" fill="#62432f" /><path d="M30 24 Q40 32 50 24 L46 34 Q40 30 34 34Z" fill="#ff6a2b" /><path d="M44 30 Q48 46 42 58 L46 60 Q54 46 48 30Z" fill="#ff8a2b" /></>,
  island: () => <><ellipse cx="40" cy="64" rx="32" ry="9" fill="#2e86c1" opacity=".5" /><ellipse cx="40" cy="60" rx="26" ry="8" fill="#f1d58f" /><path d="M42 60 Q38 40 46 22" stroke="#8a5a30" strokeWidth="5" fill="none" strokeLinecap="round" /><g className="w-sway" style={{ transformOrigin: '46px 22px' }}><path d="M46 22 Q30 14 18 24 Q32 20 46 24Z" fill="#3f9b3a" /><path d="M46 22 Q60 10 72 18 Q58 18 46 24Z" fill="#52b548" /><path d="M46 22 Q42 8 30 6 Q44 12 46 24Z" fill="#3f9b3a" /><path d="M46 22 Q58 26 64 38 Q52 28 46 24Z" fill="#52b548" /></g><circle cx="44" cy="26" r="3" fill="#8a5a30" /></>,
  boat: () => <g className="w-bob"><path d="M10 52 H70 L60 66 H20Z" fill="#d65a42" /><path d="M10 52 H70 L67 56 H13Z" fill="#fff" opacity=".5" /><rect x="38" y="14" width="3" height="38" fill="#8a5a30" /><path d="M41 16 L64 48 H41Z" fill="#fff" /><path d="M38 20 L20 48 H38Z" fill="#f4f7fa" /><path d="M41 12 l10 3 l-10 3z" fill="#ffc800" /><path d="M4 68 q8 -5 16 0 q8 5 16 0 q8 -5 16 0 q8 5 16 0 q8 -5 12 0" stroke="#fff" strokeWidth="2.5" fill="none" opacity=".8" /></g>,
  fish: () => <><g className="w-jump"><path d="M24 40 Q40 24 56 40 Q40 56 24 40Z" fill="#ff9600" /><path d="M56 40 L68 30 V50Z" fill="#ff7b00" /><circle cx="32" cy="38" r="2.4" fill="#1d2b36" /><path d="M38 32 q4 8 0 16" stroke="#ffc36b" strokeWidth="2" fill="none" /></g><path d="M18 66 q10 -8 22 0 q12 8 22 0" stroke="#fff" strokeWidth="3" fill="none" opacity=".8" /></>,
  whale: () => <><path className="w-spout" d="M54 18 q-4 -10 -10 -10 M54 18 q4 -10 10 -10 M54 18 v-12" stroke="#bfe6fb" strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M10 50 Q20 26 52 30 Q72 32 70 50 Q66 64 40 64 Q20 64 10 50Z" fill="#3c7fb4" /><path d="M14 54 Q40 66 68 52 Q60 64 40 64 Q22 64 14 54Z" fill="#cfe8f7" /><path d="M10 50 L2 40 L4 56Z" fill="#3c7fb4" /><circle cx="56" cy="44" r="2.6" fill="#0f2a3d" /></>,
  lighthouse: () => <><Shadow w={16} /><path d="M28 70 L32 22 H48 L52 70Z" fill="#fff" /><path d="M31 34 H49 L50 46 H30Z M29 56 H51 L52 66 H28Z" fill="#ff4b4b" /><rect x="30" y="14" width="20" height="10" rx="2" fill="#ffd34d" className="w-glow" /><path d="M28 14 L40 4 L52 14Z" fill="#d65a42" /><path d="M50 18 L76 10 V28Z" fill="#ffe58a" opacity=".55" className="w-glow" /></>,
  cloud: () => <g className="w-drift"><circle cx="26" cy="44" r="12" fill="#fff" /><circle cx="40" cy="36" r="16" fill="#fff" /><circle cx="56" cy="44" r="12" fill="#fff" /><rect x="20" y="44" width="42" height="12" rx="6" fill="#fff" /><path d="M20 54 H62" stroke="#cfe3f1" strokeWidth="3" strokeLinecap="round" /></g>,
  sun: () => <><g className="w-spin" style={{ transformOrigin: '40px 38px' }}>{Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5; return <path key={i} d={`M${40 + 20 * Math.cos(a)} ${38 + 20 * Math.sin(a)} L${40 + 30 * Math.cos(a)} ${38 + 30 * Math.sin(a)}`} stroke="#ffb020" strokeWidth="4" strokeLinecap="round" /> })}</g><circle cx="40" cy="38" r="16" fill="#ffd34d" /><circle cx="34" cy="36" r="2" fill="#7a4a00" /><circle cx="46" cy="36" r="2" fill="#7a4a00" /><path d="M34 43 q6 5 12 0" stroke="#7a4a00" strokeWidth="2" fill="none" strokeLinecap="round" /></>,
  rainbow: () => <>{['#ff4b4b', '#ff9600', '#ffd34d', '#58cc02', '#1cb0f6', '#a56cf0'].map((c, i) => <path key={c} d={`M${8 + i * 4} 66 A${32 - i * 4} ${32 - i * 4} 0 0 1 ${72 - i * 4} 66`} stroke={c} strokeWidth="4" fill="none" />)}<circle cx="12" cy="66" r="7" fill="#fff" /><circle cx="68" cy="66" r="7" fill="#fff" /></>,
  balloon: () => <g className="w-bob"><path d="M40 8 C58 8 62 30 48 44 L44 50 H36 L32 44 C18 30 22 8 40 8Z" fill="#ff6a4d" /><path d="M40 8 C46 8 48 30 44 50 H36 C32 30 34 8 40 8Z" fill="#ffd34d" /><path d="M36 50 L34 58 M44 50 L46 58" stroke="#8a5a30" strokeWidth="1.5" /><rect x="33" y="58" width="14" height="10" rx="2" fill="#a5703f" /></g>,
  turbine: () => <><Shadow w={10} /><path d="M38 70 L39 30 H41 L42 70Z" fill="#e8edf2" /><g className="w-spin" style={{ transformOrigin: '40px 28px' }}>{[0, 120, 240].map((a) => <path key={a} d="M40 28 L37 6 Q40 2 43 6Z" fill="#fff" stroke="#c5ced6" strokeWidth="1" transform={`rotate(${a} 40 28)`} />)}</g><circle cx="40" cy="28" r="3.5" fill="#9aa7b0" /></>,
  solar: () => <><Shadow w={22} /><path d="M38 70 V52 H42 V70Z" fill="#9aa7b0" /><path d="M12 48 L24 28 H68 L56 48Z" fill="#2563a8" />{[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => <path key={`${r}${c}`} d={`M${15 + c * 11 + r * 4} ${44 - r * 6} l2.6 -4.4 h8.4 l-2.6 4.4z`} fill="#4f8fd6" />))}</>,
  mushroom: () => <><Shadow w={14} /><rect x="34" y="44" width="12" height="26" rx="5" fill="#fff4dc" /><path d="M14 46 Q16 18 40 18 Q64 18 66 46Z" fill="#ff4b4b" />{[[28, 32], [44, 26], [54, 38], [36, 40]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.6" fill="#fff" />)}</>,
  compass: () => <><Shadow w={18} /><circle cx="40" cy="44" r="24" fill="#f6e7c1" stroke="#a5703f" strokeWidth="4" /><path d="M40 22 L46 44 L40 66 L34 44Z" fill="#e8d3a2" /><path d="M40 22 L46 44 H34Z" fill="#ff4b4b" /><path d="M18 44 L40 38 L62 44 L40 50Z" fill="#a5703f" opacity=".45" /><circle cx="40" cy="44" r="3" fill="#5b3b1d" /></>,
  chest: () => <><Shadow w={20} /><rect x="16" y="44" width="48" height="26" rx="4" fill="#a5703f" /><path d="M16 46 Q16 28 40 28 Q64 28 64 46Z" fill="#c98a4b" /><rect x="16" y="44" width="48" height="5" fill="#ffc800" /><rect x="36" y="42" width="8" height="12" rx="2" fill="#ffc800" />{[[24, 30], [52, 30], [40, 24]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill="#ffd34d" className="w-twinkle" style={{ animationDelay: `${i * .4}s` }} />)}</>,
  tent: () => <><Shadow w={24} /><path d="M10 70 L40 18 L70 70Z" fill="#ff9600" /><path d="M40 18 L70 70 H54Z" fill="#e07b00" /><path d="M32 70 L40 46 L48 70Z" fill="#7a4a00" /><path d="M40 18 V10 l8 3 l-8 3" fill="#ff4b4b" stroke="#8a5a30" strokeWidth="1.5" /></>,
  planet: () => <><circle cx="40" cy="38" r="18" fill="#b07cf0" /><path d="M26 30 Q40 26 54 34" stroke="#d3b4ff" strokeWidth="4" fill="none" opacity=".7" /><ellipse cx="40" cy="40" rx="32" ry="8" fill="none" stroke="#ffd34d" strokeWidth="4" transform="rotate(-14 40 40)" /><path d="M22 34 A18 18 0 0 0 58 42" fill="#b07cf0" opacity="0" /></>,
  star: () => <path className="w-twinkle" d="M40 12 l7 16 17 2 -13 11 4 17 -15 -9 -15 9 4 -17 -13 -11 17 -2z" fill="#ffd34d" stroke="#ffb020" strokeWidth="2" strokeLinejoin="round" />,
  rocket: () => <g className="w-bob"><path className="w-flame" d="M34 58 Q40 76 46 58Z" fill="#ff9600" /><path d="M40 6 Q54 20 52 50 H28 Q26 20 40 6Z" fill="#f4f7fa" /><path d="M40 6 Q47 13 50 22 H30 Q33 13 40 6Z" fill="#ff4b4b" /><circle cx="40" cy="32" r="6" fill="#1cb0f6" stroke="#9aa7b0" strokeWidth="2" /><path d="M28 40 L18 56 L28 52Z M52 40 L62 56 L52 52Z" fill="#ff4b4b" /></g>,
  moon: () => <><circle cx="40" cy="40" r="20" fill="#e3e7ec" /><circle cx="33" cy="34" r="4" fill="#c7ced6" /><circle cx="46" cy="46" r="5" fill="#c7ced6" /><circle cx="46" cy="30" r="2.5" fill="#c7ced6" /><path d="M24 30 A20 20 0 0 0 40 60 A24 24 0 0 1 24 30Z" fill="#cfd5dc" /></>,
  satellite: () => <g className="w-bob"><rect x="32" y="32" width="16" height="16" rx="3" fill="#cfd6dc" transform="rotate(20 40 40)" /><rect x="6" y="30" width="22" height="12" rx="2" fill="#2563a8" transform="rotate(20 40 40)" /><rect x="52" y="38" width="22" height="12" rx="2" fill="#2563a8" transform="rotate(20 40 40)" /><path d="M44 30 l8 -12" stroke="#9aa7b0" strokeWidth="2" /><circle cx="53" cy="17" r="3" fill="#ff4b4b" /></g>,
  comet: () => <><path d="M14 18 Q38 30 52 48" stroke="#bfe6fb" strokeWidth="8" strokeLinecap="round" opacity=".5" /><path d="M20 24 Q40 34 52 48" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".7" /><circle cx="54" cy="50" r="8" fill="#fff" /><circle cx="54" cy="50" r="4" fill="#bfe6fb" /></>,
  trophy: () => <><Shadow w={16} /><path d="M24 14 H56 V30 Q56 46 40 48 Q24 46 24 30Z" fill="#ffc800" /><path d="M24 18 H14 Q14 34 26 34 M56 18 H66 Q66 34 54 34" stroke="#ffb020" strokeWidth="4" fill="none" /><rect x="36" y="48" width="8" height="10" fill="#ffb020" /><rect x="26" y="58" width="28" height="10" rx="3" fill="#a5703f" /><path d="M32 20 L36 36" stroke="#fff" strokeWidth="3" opacity=".6" strokeLinecap="round" /></>,
  crystal: () => <><Shadow w={18} /><path d="M40 10 L54 30 L46 70 H34 L26 30Z" fill="#a56cf0" /><path d="M40 10 L54 30 L40 34Z" fill="#c9a2ff" /><path d="M20 40 L28 34 L32 70 H22Z" fill="#7b4ad6" /><path d="M58 44 L64 38 L66 70 H56Z" fill="#8e5ce6" /><circle cx="44" cy="22" r="2.4" fill="#fff" className="w-twinkle" /></>,
}

/** Декорация у плитки. side: 'l' | 'r' — с какой стороны от тропы. */
export function Deco({ kind, side, big = false }) {
  const Art = S[kind]
  if (!Art) return null
  return (
    <span className={`w-deco ${side} ${big ? 'big' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 80 80">{Art()}</svg>
    </span>
  )
}

/** Облака над дальней частью пути: пушистая кромка и дымка до конца сцены. Клики проходят насквозь. */
export function CloudBank() {
  return <div className="w-fog" aria-hidden="true"><div /></div>
}

// ── Мелкие детали у тропы: трава, цветы, камешки, искры ──
const FILLERS = {
  space: ['sparkle', 'asteroid', 'sparkle'], map: ['xmark', 'tuft', 'pebbles'], mountains: ['pebbles', 'tuft', 'flower'],
  ocean: ['wave', 'bubbles', 'wave'], sky: ['bird', 'sparkle', 'bird'], forest: ['flower', 'tuft', 'shroom'], volcano: ['crack', 'pebbles', 'crack'],
  city: ['lamp', 'flower', 'tuft'], eco: ['flower', 'tuft', 'flower'], steppe: ['tuft', 'flower', 'pebbles'], summit: ['gem', 'sparkle', 'gem'],
}
const F = {
  flower: () => <><path d="M20 22 V36" stroke="#3f9b3a" strokeWidth="2.5" />{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="20" cy="15" rx="4" ry="6" fill="#ff8fb8" transform={`rotate(${a} 20 20)`} />)}<circle cx="20" cy="20" r="3.5" fill="#ffd34d" /></>,
  tuft: () => <path d="M10 36 Q12 22 14 36 Q17 18 20 36 Q23 20 26 36 Q28 24 30 36Z" fill="#3c8f35" opacity=".85" />,
  pebbles: () => <><ellipse cx="13" cy="31" rx="6" ry="4" fill="#a5b0ba" /><ellipse cx="25" cy="33" rx="5" ry="3.4" fill="#8c98a3" /><ellipse cx="21" cy="26" rx="3.6" ry="2.6" fill="#c3ccd3" /></>,
  sparkle: () => <path className="w-twinkle" d="M20 6 L23 17 L34 20 L23 23 L20 34 L17 23 L6 20 L17 17Z" fill="#fff6b0" />,
  asteroid: () => <><path d="M8 22 Q10 10 22 10 Q34 12 32 24 Q28 34 16 32 Q6 30 8 22Z" fill="#8a7f99" /><circle cx="16" cy="18" r="3" fill="#6f6680" /><circle cx="25" cy="25" r="2.4" fill="#6f6680" /></>,
  xmark: () => <path d="M10 12 L30 32 M30 12 L10 32" stroke="#d65a42" strokeWidth="5" strokeLinecap="round" />,
  wave: () => <path className="w-bob" d="M4 26 q6 -8 12 0 q6 8 12 0 q6 -8 10 -2" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".85" />,
  bubbles: () => <g fill="none" stroke="#fff" strokeWidth="2" opacity=".8"><circle cx="14" cy="26" r="5" /><circle cx="25" cy="18" r="3.5" /><circle cx="22" cy="31" r="2.5" /></g>,
  bird: () => <path className="w-soar" d="M6 20 Q12 13 20 20 Q28 13 34 20" fill="none" stroke="#3b4d5c" strokeWidth="2.6" strokeLinecap="round" />,
  shroom: () => <><rect x="17" y="22" width="6" height="12" rx="3" fill="#fff4dc" /><path d="M8 24 Q10 10 20 10 Q30 10 32 24Z" fill="#ff8a3d" /><circle cx="16" cy="17" r="2" fill="#fff" /><circle cx="24" cy="15" r="2" fill="#fff" /></>,
  crack: () => <path className="w-glow" d="M6 30 L14 24 L18 30 L26 20 L34 26" fill="none" stroke="#ff7a2b" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />,
  lamp: () => <><rect x="18.5" y="10" width="3" height="26" fill="#5e6f80" /><path d="M14 10 H26 L23 4 H17Z" fill="#5e6f80" /><circle cx="20" cy="12" r="3.5" fill="#ffe58a" className="w-glow" /></>,
  gem: () => <><path d="M12 16 L20 8 L28 16 L20 34Z" fill="#c9a2ff" /><path d="M12 16 H28 L20 34Z" fill="#a56cf0" /></>,
}
export const fillerFor = (world, i) => { const f = FILLERS[world] ?? FILLERS.forest; return f[(i * 2 + 1) % f.length] }
export function Filler({ kind, side }) {
  const Art = F[kind]
  return Art ? <span className={`w-fill ${side}`} aria-hidden="true"><svg viewBox="0 0 40 40">{Art()}</svg></span> : null
}

// ── Живность над сценой: пролетает поверх, не мешая нажатиям ──
const AMB = {
  space: ['shoot', 'shoot', 'ufo'], map: ['gull', 'butterfly'], mountains: ['birds', 'eagleA'], ocean: ['gull', 'gull', 'birds'],
  sky: ['birds', 'plane', 'birds'], forest: ['butterfly', 'butterfly', 'birds'], volcano: ['ember', 'ember', 'ember'], city: ['plane', 'birds'],
  eco: ['butterfly', 'butterfly', 'bee'], steppe: ['eagleA', 'birds'], summit: ['shoot', 'birds'],
}
const A = {
  shoot: () => <><path d="M0 4 L44 4" stroke="url(#w-tail)" strokeWidth="3" strokeLinecap="round" /><defs><linearGradient id="w-tail"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" /></linearGradient></defs><circle cx="44" cy="4" r="3" fill="#fff" /></>,
  ufo: () => <><ellipse cx="22" cy="14" rx="20" ry="6" fill="#9aa7b0" /><path d="M12 12 Q22 -2 32 12Z" fill="#7fd3ff" /><circle cx="12" cy="15" r="1.6" fill="#ffd34d" /><circle cx="22" cy="17" r="1.6" fill="#ffd34d" /><circle cx="32" cy="15" r="1.6" fill="#ffd34d" /></>,
  gull: () => <path d="M2 10 Q10 2 18 10 Q26 2 34 10" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />,
  birds: () => <g fill="none" stroke="#2f3e4b" strokeWidth="2.2" strokeLinecap="round"><path d="M2 12 Q7 7 12 12 Q17 7 22 12" /><path d="M20 4 Q24 0 28 4 Q32 0 36 4" /></g>,
  eagleA: () => <path d="M2 12 Q12 2 22 10 Q32 2 42 12 Q32 9 22 14 Q12 9 2 12Z" fill="#6b4a2f" />,
  plane: () => <><path d="M2 10 H34 Q40 10 40 13 Q40 16 34 16 H2Z" fill="#fff" /><path d="M16 10 L24 2 H28 L24 10Z M16 16 L24 24 H28 L24 16Z M4 10 L2 4 H6 L10 10Z" fill="#e3e8ed" /><path d="M-40 13 H2" stroke="#fff" strokeWidth="2" opacity=".5" strokeDasharray="4 4" /></>,
  butterfly: () => <g className="w-flap"><path d="M12 12 Q2 0 2 10 Q2 18 12 14Z M12 12 Q22 0 22 10 Q22 18 12 14Z" fill="#ffb020" /><path d="M12 6 V18" stroke="#3b2a1a" strokeWidth="1.6" /></g>,
  bee: () => <><ellipse cx="12" cy="12" rx="8" ry="5" fill="#ffd34d" /><path d="M10 7.5 V16.5 M14 7.5 V16.5" stroke="#3b2a1a" strokeWidth="2" /><ellipse cx="10" cy="5" rx="4" ry="3" fill="#fff" opacity=".8" /></>,
  ember: () => <circle cx="6" cy="6" r="4" fill="#ff8a2b" />,
}
export function WorldAmbient({ world }) {
  const list = AMB[world] ?? AMB.forest
  return list.map((k, i) => {
    const Art = A[k]
    return Art ? <span key={i} className={`w-amb a-${k}`} style={{ '--n': i }} aria-hidden="true"><svg viewBox="0 0 44 26" overflow="visible">{Art()}</svg></span> : null
  })
}
