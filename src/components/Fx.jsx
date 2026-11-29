// Небольшие визуальные компоненты v2 (идеи Magic UI: border-beam, sparkles-text, particles), без внешних зависимостей.

/** Луч света, бегущий по рамке родителя. Родителю нужен position: relative. */
export function Beam({ color = 'var(--green)', color2 = '#38bdf8', duration = 5 }) {
  return <i className="fx-beam" aria-hidden="true" style={{ '--b1': color, '--b2': color2, '--bd': `${duration}s` }} />
}

const STARS = [[8, 12, 0], [88, 6, 0.5], [20, 82, 0.9], [94, 70, 0.3], [52, -8, 1.2], [70, 96, 0.7]]

/** Текст с мерцающими звёздочками вокруг. */
export function Sparkles({ children, className = '' }) {
  return (
    <span className={`fx-sparkles ${className}`}>
      {children}
      {STARS.map(([x, y, d], i) => (
        <svg key={i} className="fx-star" viewBox="0 0 21 21" aria-hidden="true" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }}>
          <path d="M10.5 0 L12.6 8.4 L21 10.5 L12.6 12.6 L10.5 21 L8.4 12.6 L0 10.5 L8.4 8.4Z" fill={i % 2 ? '#facc15' : '#22c55e'} />
        </svg>
      ))}
    </span>
  )
}

const DOTS = Array.from({ length: 14 }, (_, i) => ({
  x: (i * 37) % 100, y: (i * 53) % 100, s: 4 + (i % 4) * 3, d: 14 + (i % 5) * 4, delay: -i * 1.7, c: ['g', 'b', 'y'][i % 3],
}))

/** Живой фон: мягкое «северное сияние» и плывущие частицы. Лежит под всем интерфейсом. */
export function Ambient() {
  return (
    <div className="fx-ambient" aria-hidden="true">
      <i className="fx-aurora a1" /><i className="fx-aurora a2" /><i className="fx-aurora a3" />
      {DOTS.map((p, i) => (
        <i key={i} className={`fx-dot ${p.c}`} style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.s, height: p.s, animationDuration: `${p.d}s`, animationDelay: `${p.delay}s` }} />
      ))}
    </div>
  )
}
