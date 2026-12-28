import { fmtMin } from '../lib/time'

type Stop = { key: string; start: number; end?: number; title: string; done?: boolean }

export default function DayPath({ from, to, now, stops }: { from: number; to: number; now: number; stops: Stop[] }) {
  const span = Math.max(60, to - from)
  const x = (m: number) => `${Math.max(0, Math.min(100, ((m - from) / span) * 100))}%`
  const nowIn = now >= from && now <= to
  const hours: number[] = []
  for (let h = Math.ceil(from / 60); h * 60 <= to; h += span > 600 ? 3 : 2) hours.push(h * 60)
  return (
    <div className="camino" role="img" aria-label={`Camino del día de ${fmtMin(from)} a ${fmtMin(to)}${nowIn ? `, ahora son las ${fmtMin(now)}` : ''}: ${stops.map((s) => `${fmtMin(s.start)} ${s.title}`).join(', ') || 'sin paradas'}`}>
      <div className="camino-pista">
        <span className="camino-hecho" style={{ width: nowIn ? x(now) : now > to ? '100%' : '0%' }} />
        {stops.filter((s) => s.end).map((s) => <span key={`b-${s.key}`} className="camino-tramo" style={{ left: x(s.start), width: `calc(${x(s.end!)} - ${x(s.start)})` }} />)}
        {stops.map((s) => <span key={s.key} className={`camino-parada${s.done || (s.end ?? s.start) < now ? ' pasada' : ''}`} style={{ left: x(s.start) }} title={`${fmtMin(s.start)} · ${s.title}`} />)}
        {nowIn && <span className="camino-ahora" style={{ left: x(now) }}><span className="camino-ahora-txt">{fmtMin(now)}</span></span>}
      </div>
      <div className="camino-horas" aria-hidden>{hours.map((h) => <span key={h} style={{ left: x(h) }}>{fmtMin(h)}</span>)}</div>
    </div>
  )
}
