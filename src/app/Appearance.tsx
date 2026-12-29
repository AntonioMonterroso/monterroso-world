import { ChevronLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/ui'
import { readLocal, saveAppearance, type Appearance, type Mode } from '../lib/appearance'

const SECS = [
  { name: 'Hoy', color: 'Lavanda cielo', why: 'Sereno, para empezar el día con calma', c: ['#6E72BE', '#A3A6DE', '#DCDDF3'] },
  { name: 'Agenda', color: 'Niebla', why: 'Azul de cielo: tus horas', c: ['#557A98', '#9AB5CB', '#D2E0EB'] },
  { name: 'Trabajo y Música', color: 'Coral durazno', why: 'Cálido y con energía para crear', c: ['#D06A52', '#EBA08C', '#F6D9CE'] },
  { name: 'Dinero', color: 'Salvia', why: 'Verde que crece: tu ahorro', c: ['#4A8478', '#8DBBB0', '#CBE2DB'] },
  { name: 'Personal y Privado', color: 'Ciruela', why: 'Tranquilo y personal: cuerpo y hábitos', c: ['#8C6A8A', '#C0A3BD', '#E6D7E3'] },
]

const MODES: { id: Mode; label: string }[] = [{ id: 'claro', label: 'Claro' }, { id: 'oscuro', label: 'Oscuro' }, { id: 'auto', label: 'Automático' }]

export default function AppearancePage() {
  const [a, setA] = useState<Appearance>(() => readLocal())
  useEffect(() => { setA(readLocal()) }, [])
  const set = (patch: Partial<Appearance>) => { const next = { ...a, ...patch }; setA(next); saveAppearance(next) }

  return (
    <div>
      <Link to="/app/ajustes" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm" style={{ color: 'var(--ink-soft)' }}><ChevronLeft size={16} aria-hidden /> Ajustes</Link>
      <PageHeader eyebrow="Ajustes" title="Apariencia" sub="Cada sección tiene su propio color y cambia suave al pasar de una a otra. Aquí eliges si lo ves claro u oscuro." />

      <section aria-label="Vista previa" className="mt-2 grid gap-2 rounded-[28px] p-3" style={{ background: 'var(--fondo)', boxShadow: 'inset 0 0 0 2px var(--borde)' }}>
        <div className="grid gap-2 rounded-[22px] p-3" style={{ background: 'var(--marca-suave)' }}>
          <p className="etq">Ahora te conviene</p>
          <p className="font-display text-xl">Barbería Imperio tiene un cobro por hacer</p>
          <span className="btn btn-primary !min-h-10 w-fit">Cobrado</span>
        </div>
        <div className="flex gap-2"><span className="chip-btn" style={{ background: 'var(--web-suave)', color: 'var(--web-texto)' }}>Trabajo</span><span className="chip-btn" style={{ background: 'var(--musica-suave)', color: 'var(--musica-texto)' }}>Música</span><span className="chip-btn" style={{ background: 'var(--personal-suave)', color: 'var(--personal-texto)' }}>Personal</span></div>
      </section>

      <p className="etq mt-6">Modo</p>
      <div role="group" aria-label="Modo" className="mt-2 flex gap-1 rounded-full p-1" style={{ background: 'var(--superficie-2)' }}>
        {MODES.map((m) => <button key={m.id} type="button" title={`Ver la app en modo ${m.label.toLowerCase()}`} aria-pressed={a.mode === m.id} onClick={() => set({ mode: m.id })} className="min-h-11 flex-1 rounded-full text-sm font-semibold" style={{ background: a.mode === m.id ? 'var(--superficie)' : 'transparent', color: a.mode === m.id ? 'var(--tinta)' : 'var(--tinta-suave)', boxShadow: a.mode === m.id ? 'var(--sombra-1)' : undefined }}>{m.label}</button>)}
      </div>

      <p className="etq mt-6">Un color para cada sección</p>
      <ul className="group-list mt-2">
        {SECS.map((x) => (
          <li key={x.name} className="row"><div className="row-hit">
            <span className="flex shrink-0" aria-hidden>{x.c.map((c, i) => <span key={c} className="size-5 rounded-full" style={{ background: c, marginLeft: i ? -6 : 0, boxShadow: '0 0 0 2px var(--superficie)' }} />)}</span>
            <span className="min-w-0"><span className="block text-[15px] font-semibold">{x.name} · {x.color}</span><span className="block text-xs" style={{ color: 'var(--tinta-suave)' }}>{x.why}</span></span>
          </div></li>
        ))}
      </ul>
    </div>
  )
}
