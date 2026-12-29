import { Loader2, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { blockApplies, kindMeta, useBlocks } from '../../lib/data'
import { eventKinds, reminderMeta, useEvents } from '../../lib/events'
import { fmtMin, localISO, nowMin } from '../../lib/time'

const PX = 64
const WD = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
const dayWord = (off: number, d: Date) => (off === 0 ? 'hoy' : off === 1 ? 'mañana' : off === 2 ? 'pasado mañana' : WD[d.getDay()])

export default function AgendaDia() {
  const { blocks, loading } = useBlocks()
  const ev = useEvents()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t) }, [])
  const [sp, setSp] = useSearchParams()
  const off = Math.max(0, Math.min(6, Number(sp.get('d') ?? 0) || 0))
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(now, i)), [now])
  const sel = days[off]
  const day = localISO(sel)
  const isToday = off === 0
  const m = isToday ? nowMin(now) : -1

  const countFor = (d: Date) => { const iso = localISO(d); return blocks.filter((b) => blockApplies(b, iso)).length + ev.between(iso, iso).length }
  const bl = useMemo(() => blocks.filter((b) => blockApplies(b, day)), [blocks, day])
  const occ = useMemo(() => ev.between(day, day), [ev, day])
  const ref = isToday ? m : 8 * 60
  const from = Math.max(0, Math.floor((Math.min(ref - 60, ...bl.map((b) => b.start_min), ...occ.map((o) => o.event.start_min), 8 * 60)) / 60)) * 60
  const to = Math.min(24 * 60, Math.ceil((Math.max(ref + 60, ...bl.map((b) => b.end_min), ...occ.map((o) => (o.event as { end_min?: number | null }).end_min ?? o.event.start_min + 45), 20 * 60)) / 60) * 60)
  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60)
  const y = (min: number) => ((min - from) / 60) * PX
  const word = dayWord(off, sel)
  const anotar = (h?: number) => window.dispatchEvent(new CustomEvent('mw-anotar', { detail: { text: h === undefined ? `${word} ` : `${word} ${fmtMin(h)} ` } }))
  const pick = (i: number) => { const n = new URLSearchParams(sp); if (i === 0) n.delete('d'); else n.set('d', String(i)); setSp(n, { replace: true }) }
  const label = sel.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="grid gap-4">
      <header className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-4xl capitalize">{isToday ? 'Hoy' : off === 1 ? 'Mañana' : WD[sel.getDay()]}</h1>
          <p className="mt-1 text-sm first-letter:uppercase" style={{ color: 'var(--tinta-suave)' }}>{label} · {bl.length + occ.length === 0 ? 'día libre' : `${bl.length + occ.length} ${bl.length + occ.length === 1 ? 'cosa' : 'cosas'}`}</p>
        </div>
        <button type="button" className="btn btn-primary !min-h-11 shrink-0" onClick={() => anotar()} title={`Anotar algo para ${word}`}><Plus size={16} aria-hidden /> Anotar</button>
      </header>

      <div className="dias-mw" role="tablist" aria-label="Elegir día">
        {days.map((d, i) => {
          const n = countFor(d)
          return (
            <button key={i} type="button" role="tab" aria-selected={i === off} className="dia-mw" onClick={() => pick(i)} title={`Ver ${d.toLocaleDateString('es', { weekday: 'long', day: 'numeric' })}`}>
              <span className="dia-mw-sem">{i === 0 ? 'Hoy' : d.toLocaleDateString('es', { weekday: 'short' }).replace('.', '')}</span>
              <span className="dia-mw-num">{d.getDate()}</span>
              <span className="dia-mw-pts" aria-label={n ? `${n} cosas` : 'libre'}>{Array.from({ length: Math.min(3, n) }, (_, k) => <i key={k} />)}</span>
            </button>
          )
        })}
      </div>

      {loading || ev.loading ? <div className="grid h-48 place-items-center"><Loader2 className="animate-spin" aria-label="Cargando" /></div> : (
        <section className="linea-mw" aria-label={`Línea de tiempo de ${word}`}>
          <div key={day} className="linea-mw-in relative ml-12" style={{ height: (to - from) / 60 * PX }} role="list">
            {hours.slice(0, -1).map((h) => (
              <button key={`t${h}`} type="button" className="linea-hueco absolute right-0 left-0" style={{ top: y(h), height: PX }} aria-label={`Anotar algo ${word} a las ${fmtMin(h)}`} title={`Anotar algo ${word} a las ${fmtMin(h)}`} onClick={() => anotar(h)} />
            ))}
            {hours.map((h) => (
              <div key={h} className="pointer-events-none absolute right-0 left-0 border-t" style={{ top: y(h), borderColor: 'var(--borde)' }} aria-hidden>
                <span className="absolute -top-2.5 -left-12 w-10 text-right text-xs" style={{ color: 'var(--tinta-suave)', fontVariantNumeric: 'tabular-nums' }}>{fmtMin(h)}</span>
              </div>
            ))}
            {bl.map((b) => (
              <div key={b.id} role="listitem" className="ev-mw absolute left-1 w-[38%]" style={{ top: y(b.start_min) + 1, height: Math.max(30, y(b.end_min) - y(b.start_min) - 3), ['--c' as string]: kindMeta[b.kind].color }}>
                <p className="truncate font-semibold">{b.title}</p><p className="text-xs" style={{ color: 'var(--tinta-suave)' }}>{fmtMin(b.start_min)} – {fmtMin(b.end_min)}</p>
              </div>
            ))}
            {occ.map((o) => {
              const end = (o.event as { end_min?: number | null }).end_min ?? o.event.start_min + 45
              const c = o.event.type === 'reminder' ? reminderMeta.color : eventKinds[o.event.kind].color
              return (
                <div key={o.event.id + o.date} role="listitem" className="ev-mw ev-mw-evento absolute right-1 w-[56%]" style={{ top: y(o.event.start_min) + 1, height: Math.max(34, y(end) - y(o.event.start_min) - 3), ['--c' as string]: c, opacity: o.state.done ? 0.55 : 1 }}>
                  <p className={`truncate font-semibold ${o.state.done ? 'line-through' : ''}`}>{o.event.title}</p><p className="truncate text-xs" style={{ color: 'var(--tinta-suave)' }}>{fmtMin(o.event.start_min)}{o.event.location ? ` · ${o.event.location}` : ''}</p>
                </div>
              )
            })}
            {isToday && m >= from && m <= to && (
              <div className="pointer-events-none absolute right-0 left-0 z-10 flex items-center" style={{ top: y(m) }} aria-label={`Ahora, ${fmtMin(m)}`}>
                <span className="ahora-punto -ml-1.5 size-3 rounded-full" style={{ background: 'var(--marca)' }} /><span className="h-0.5 flex-1 rounded-full" style={{ background: 'var(--marca)' }} />
              </div>
            )}
            {bl.length === 0 && occ.length === 0 && <p className="pointer-events-none absolute top-6 left-1 text-sm" style={{ color: 'var(--tinta-suave)' }}>Nada programado. Toca una hora para anotar algo.</p>}
          </div>
        </section>
      )}
    </div>
  )
}
