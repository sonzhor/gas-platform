import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from './Icon'

// Гас — плоская SVG-иллюстрация. Мимика меняется в зависимости от шага.
// Настроения: happy, cheer, wow, think, wave, oops, proud, sleep, talk.
// anim=false — статичная картинка (мелкие аватары в списках). Всё движение выключается при prefers-reduced-motion.
const INK = '#0f2236'
const LAND = 'M6 50 C9 30 30 20 46 28 C54 34 47 46 37 50 C29 58 23 68 15 64 C9 62 5 57 6 50Z M70 72 C82 64 102 70 100 86 C98 98 78 102 68 94 C62 88 62 78 70 72Z M78 26 C88 22 98 30 92 38 C86 44 72 36 78 26Z'
const TAP_SIZE = 70
const POKE_MS = 900

function Brows({ mood }) {
  const d = {
    think: 'M37 37 Q46 35 55 37 M65 33 L83 29',
    oops: 'M37 40 Q46 37 55 33 M65 33 Q74 37 83 40',
    wow: 'M37 33 Q46 26 55 31 M65 31 Q74 26 83 33',
    cheer: 'M37 35 Q46 29 55 34 M65 34 Q74 29 83 35',
  }[mood] ?? 'M38 37 Q46 32 54 36 M66 36 Q74 32 82 37'
  return <path className="m-brows" d={d} fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
}

function Eyes({ mood }) {
  if (mood === 'proud' || mood === 'sleep') {
    const d = mood === 'proud' ? 'M37 56 Q46 46 55 56 M65 56 Q74 46 83 56' : 'M37 53 Q46 60 55 53 M65 53 Q74 60 83 53'
    return <path d={d} fill="none" stroke={INK} strokeWidth="3.8" strokeLinecap="round" />
  }
  const eye = cx => (
    <g key={cx}>
      <ellipse cx={cx} cy="54" rx="7" ry="8" fill="#fff" />
      <circle className="m-pupil" cx={cx} cy="54" r={mood === 'wow' ? 4.8 : 4.2} fill={INK} />
    </g>
  )
  return <g className="m-eyes">{eye(46)}{eye(74)}</g>
}

function Mouth({ mood }) {
  const line = (d) => <path d={d} fill="none" stroke={INK} strokeWidth="3.4" strokeLinecap="round" />
  switch (mood) {
    case 'cheer': case 'proud': return line('M48 69 Q60 84 72 69')
    case 'wow': return <ellipse cx="60" cy="75" rx="5" ry="6.4" fill={INK} />
    case 'think': return line('M53 74 Q60 71 68 72')
    case 'oops': return line('M52 77 Q60 71 68 77')
    case 'sleep': return <ellipse cx="60" cy="75" rx="3.4" ry="2.6" fill={INK} />
    case 'talk': return <g className="m-talk"><ellipse cx="60" cy="74" rx="7.6" ry="5.6" fill={INK} /><ellipse cx="60" cy="77" rx="4" ry="2" fill="#ff7a93" /></g>
    default: return line('M50 70 Q60 80 70 70')
  }
}

export function Mascot({ mood: base = 'happy', size = 96, className = '', anim = true, coverEyes = false }) {
  const uid = useId().replace(/:/g, '')
  const [poked, setPoked] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const tappable = anim && size >= TAP_SIZE
  const poke = () => { clearTimeout(timer.current); setPoked(true); timer.current = setTimeout(() => setPoked(false), POKE_MS) }
  const mood = poked ? 'cheer' : base
  const up = mood === 'cheer' || mood === 'proud'
  const id = (n) => `${n}-${uid}`
  const arm = (d) => <path d={d} fill="none" stroke="#3b8fe0" strokeWidth="7" strokeLinecap="round" />
  const hand = (cx, cy) => <circle cx={cx} cy={cy} r="5.4" fill="#3b8fe0" />

  return (
    <svg className={`mascot v2 m-${mood}${anim ? ' anim' : ''}${tappable ? ' tap' : ''} ${className}`} width={size} height={size} viewBox="0 0 120 120"
      role="img" aria-label="Глобус Гас" onClick={tappable ? poke : undefined} overflow="visible">
      <defs>
        <clipPath id={id('clip')}><circle cx="60" cy="60" r="46" /></clipPath>
      </defs>

      <g className="m-body" key={mood}>
        {/* Руки */}
        {!coverEyes && (up ? <><g className="m-armL">{arm('M18 62 Q6 52 10 38')}{hand(10, 36)}</g><g className="m-armR">{arm('M102 62 Q114 52 110 38')}{hand(110, 36)}</g></>
          : <><g className="m-armL">{arm('M17 70 Q9 78 13 88')}{hand(13, 90)}</g>
            {mood === 'wave' ? <g className="m-arm">{arm('M103 62 Q115 52 111 38')}{hand(111, 36)}</g> : <g className="m-armR">{arm('M103 70 Q111 78 107 88')}{hand(107, 90)}</g>}</>)}

        {/* планета */}
        <circle cx="60" cy="60" r="46" fill="#3b8fe0" />
        <g clipPath={`url(#${id('clip')})`}>
          <path d={LAND} fill="#4fc77f" />
        </g>

        {/* росток */}
        <g className="m-sprout">
          <path d="M60 15 V5" stroke="#1d7f49" strokeWidth="3" strokeLinecap="round" />
          <path d="M60 7 C49 -3 40 6 50 11 C55 13 59 10 60 7Z" fill="#4fc77f" />
          <path d="M60 7 C71 -3 80 6 70 11 C65 13 61 10 60 7Z" fill="#35b26a" />
        </g>

        {/* лицо */}
        <g className="m-face">
          <g className="m-look"><Eyes mood={mood} /></g>
          {mood !== 'proud' && mood !== 'sleep' && <Brows mood={mood} />}
          <Mouth mood={mood} />
        </g>

        {/* На экране входа Гас прикрывает глаза при вводе пароля. */}
        {coverEyes && <g className="m-hide" strokeLinecap="round">
          <path d="M17 74 Q21 80 43 56 M103 74 Q99 80 77 56" stroke="#3586d8" strokeWidth="12" fill="none" />
          {[44, 76].map(x => <g key={x} transform={`translate(${x} 55)`} fill="#63adf0" stroke="#3482cd" strokeWidth="1.8">
            <circle r="11" /><path d="M-7 -4L-6 -9 M0 -5V-11 M7 -4L6 -9" fill="none" />
          </g>)}
        </g>}
        {/* настроение */}
        {mood === 'wow' && <g className="m-spark" fill="#ffc800"><path d="M100 18 l2 4.5 4.5 2 -4.5 2 -2 4.5 -2 -4.5 -4.5 -2 4.5 -2z" /></g>}
        {mood === 'oops' && <path className="m-drop" d="M92 34 q5 7 0 10 q-5 -3 0 -10z" fill="#9ad4ff" stroke="#3a8ad6" strokeWidth="1.2" />}
        {mood === 'think' && <g className="m-orbit"><circle cx="112" cy="60" r="4.5" fill="#ffc800" /><circle cx="107" cy="44" r="2.4" fill="#ffc800" opacity=".6" /></g>}
        {mood === 'sleep' && <g fill="none" stroke="#7a8b99" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="m-z"><path d="M96 20 h10 l-10 11 h10" /><path d="M108 6 h7 l-7 8 h7" strokeWidth="2.4" /></g>}
      </g>

    </svg>
  )
}

// Плашка-сцена для уроков без схемы: персонаж + стикер темы урока в цвете модуля
export function LessonArt({ icon, color = 'var(--green)', mood = 'happy' }) {
  return (
    <div className="lart" style={{ '--c': color }} aria-hidden="true">
      <i className="lart-dot" style={{ left: '8%', top: '18%', width: 22, height: 22 }} />
      <i className="lart-dot" style={{ left: '20%', bottom: '14%', width: 12, height: 12 }} />
      <i className="lart-dot" style={{ right: '10%', top: '14%', width: 14, height: 14 }} />
      <i className="lart-dot" style={{ right: '22%', bottom: '16%', width: 24, height: 24 }} />
      <span className="lart-stk lart-l"><Icon name={icon} size={30} /></span>
      <Mascot mood={mood} size={128} />
      <span className="lart-stk lart-r"><Icon name="sparkles" size={26} /></span>
    </div>
  )
}

// Реплика Гаса: персонаж + облачко. note необязателен.
export function GasSays({ mood = 'happy', size = 56, head, note, className = '', anim = true }) {
  return (
    <div className={`gas-says ${className}`}>
      <Mascot mood={mood} size={size} anim={anim} />
      <div className="bubble"><b>{head}</b>{note && <small>{note}</small>}</div>
    </div>
  )
}
