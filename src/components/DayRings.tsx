type Ring = { label: string; value: string; pct: number; color: string }

const R = [46, 34, 22]

export default function DayRings({ rings }: { rings: Ring[] }) {
  return (
    <section aria-label="Tu día en anillos" className="anillos">
      <svg viewBox="0 0 112 112" width="112" height="112" className="anillos-svg" role="img" aria-label={rings.map((r) => `${r.label}: ${r.value}`).join(', ')}>
        {rings.map((r, i) => {
          const c = 2 * Math.PI * R[i]
          const p = Math.max(0, Math.min(1, r.pct))
          return (
            <g key={r.label} transform="rotate(-90 56 56)">
              <circle cx="56" cy="56" r={R[i]} fill="none" strokeWidth="9" style={{ stroke: 'var(--track)' }} />
              <circle className="anillo" cx="56" cy="56" r={R[i]} fill="none" strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p) + (p === 0 ? 0.001 : 0)} style={{ stroke: r.color, opacity: p === 0 ? 0 : 1 }} />
            </g>
          )
        })}
      </svg>
      <ul className="anillos-leyenda">
        {rings.map((r) => (
          <li key={r.label}><span className="anillo-punto" style={{ background: r.color }} aria-hidden /><span className="min-w-0"><span className="block text-xs" style={{ color: 'var(--tinta-suave)' }}>{r.label}</span><span className="block font-display text-lg leading-tight">{r.value}</span></span></li>
        ))}
      </ul>
    </section>
  )
}
