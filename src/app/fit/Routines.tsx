import { useMemo, useState } from 'react'
import { Copy, Loader2, Play, Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useTable } from '../../lib/table'
import NewItem from '../../components/NewItem'
import { DAYS, localISO } from '../../lib/time'
import { sessionsInLast, type Workout, type WorkoutItem } from '../../lib/fitness'
import { Empty, ErrorBar } from '../money/shared'

export default function Routines() {
  const db = useTable<Workout>('workouts', { col: 'created_at', asc: true })
  const items = useTable<WorkoutItem>('workout_items', { col: 'position', asc: true })
  const logs = useTable<{ id: string; performed_on: string; title: string; partner_id: string | null }>('workout_logs', { col: 'performed_on', asc: false })
  const nav = useNavigate()
  const [now] = useState(() => new Date())
  const today = localISO(now)
  const week7 = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - 6 + i); return localISO(d) }), [now])
  const mine = logs.rows.filter((l) => l.partner_id === null)
  const trained = new Set(mine.map((l) => l.performed_on))
  const weekN = sessionsInLast(mine, today, 7)
  const monthN = mine.filter((l) => l.performed_on.startsWith(today.slice(0, 7))).length
  const isToday = (w: Workout) => w.days.includes(now.getDay())
  const todays = db.rows.filter(isToday)
  const doneToday = (w: Workout) => mine.some((l) => l.performed_on === today && l.title === w.title)
  const pick = todays.find((w) => !doneToday(w)) ?? todays[0]
  const sorted = [...db.rows].sort((a, b) => Number(isToday(b)) - Number(isToday(a)))

  const [creating, setCreating] = useState(false)
  const create = async (title: string) => {
    const w = await db.add({ title, notes: null, days: [] })
    if (!w) throw new Error('no creada')
    setCreating(false); nav(`/app/ejercicio/rutina/${w.id}`)
  }

  const [copyOf, setCopyOf] = useState<Workout | null>(null)
  const duplicate = async (title: string) => {
    if (!copyOf) return
    const w = await db.add({ title, notes: copyOf.notes, days: [] })
    if (!w) throw new Error('no creada')
    for (const it of items.rows.filter((i) => i.workout_id === copyOf.id).sort((a, b) => a.position - b.position)) {
      await items.add({ workout_id: w.id, position: it.position, name: it.name, sets: it.sets, reps: it.reps, weight: it.weight, rest_sec: it.rest_sec, notes: it.notes })
    }
    setCopyOf(null); nav(`/app/ejercicio/rutina/${w.id}`)
  }

  return (
    <div>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-4xl">Rutinas</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--tinta-suave)' }}>Entrena y mira cómo vas.</p>
        </div>
        <button className="btn btn-primary flex-none" onClick={() => setCreating(true)} title="Crear una rutina nueva"><Plus size={18} aria-hidden /> Rutina</button>
      </header>
      <ErrorBar msg={db.error || items.error} onClose={db.clearError} />
      {db.loading ? <div className="grid h-48 place-items-center"><Loader2 className="animate-spin" aria-label="Cargando" /></div> : db.rows.length === 0 ? (
        <Empty title="Arma tu primera rutina" text="Ejercicios con series, repeticiones y peso. Luego la usas para entrenar y ver tu progreso." action="Crear rutina" onAction={() => setCreating(true)} />
      ) : (
        <div className="mt-4 grid gap-4">
          <div className="w-grid">
            <section className="w-card w-chica" aria-labelledby="sem-t">
              <h2 id="sem-t" className="w-titulo">Esta semana</h2>
              <p className="mt-2 font-display text-2xl leading-none">{weekN} {weekN === 1 ? 'sesión' : 'sesiones'}</p>
              <p className="mt-1 text-sm" style={{ color: 'var(--tinta-suave)' }}>{monthN} este mes</p>
              <div className="w-cuadros w-cuadros-hab mt-2" aria-hidden>{week7.map((d) => <i key={d} className={`${trained.has(d) ? 'on' : ''}${d === today ? ' hoy' : ''}`} />)}</div>
            </section>
            <section className="w-card w-chica" aria-labelledby="toca-t">
              <h2 id="toca-t" className="w-titulo">Hoy toca</h2>
              {pick ? (
                <>
                  <p className="mt-2 line-clamp-2 font-display text-xl leading-tight">{pick.title}</p>
                  <p className="mt-1 text-sm" style={{ color: 'var(--tinta-suave)' }}>{doneToday(pick) ? 'Ya entrenaste hoy' : `${items.rows.filter((i) => i.workout_id === pick.id).length} ejercicios`}</p>
                  <Link to={`/app/ejercicio/entrenar/${pick.id}`} className="btn btn-primary !min-h-10 mt-3 w-full" title={`Empezar ${pick.title}`}><Play size={16} aria-hidden /> Entrenar</Link>
                </>
              ) : <p className="mt-2 text-sm" style={{ color: 'var(--tinta-suave)' }}>Ninguna rutina para hoy. Asígnale días a una para verla aquí.</p>}
            </section>
          </div>

          <section className="w-card" aria-labelledby="rut-t">
            <div className="flex items-center justify-between gap-2"><h2 id="rut-t" className="font-display text-xl">Tus rutinas</h2><span className="text-sm font-semibold" style={{ color: 'var(--marca)' }}>{db.rows.length}</span></div>
            <ul className="mt-1">
              {sorted.map((w) => {
                const n = items.rows.filter((i) => i.workout_id === w.id).length
                return (
                  <li key={w.id} className="w-tarea">
                    <Link to={`/app/ejercicio/rutina/${w.id}`} className="min-w-0 flex-1" title={`Abrir ${w.title}`}>
                      <span className="block truncate font-semibold">{w.title}</span>
                      <span className="block truncate text-sm" style={{ color: 'var(--tinta-suave)' }}>{n} {n === 1 ? 'ejercicio' : 'ejercicios'}{w.days.length > 0 && ` · ${DAYS.filter((d) => w.days.includes(d.n)).map((d) => d.short).join(' ')}`}{isToday(w) ? ' · hoy' : ''}</span>
                    </Link>
                    <button type="button" className="w-ojo" onClick={() => setCopyOf(w)} aria-label={`Copiar la rutina ${w.title}`} title={`Copiar ${w.title}`}><Copy size={15} aria-hidden /></button>
                    <Link to={`/app/ejercicio/entrenar/${w.id}`} className="w-mini grid place-items-center" aria-label={`Entrenar ${w.title}`} title={`Entrenar ${w.title}`}><Play size={15} aria-hidden /></Link>
                  </li>
                )
              })}
            </ul>
          </section>
        </div>
      )}
      <NewItem open={Boolean(copyOf)} title="Copiar rutina" label="Nombre de la copia" initial={copyOf ? `${copyOf.title} (copia)` : ''} confirm="Copiar" hint="Se copian todos sus ejercicios con series, repeticiones y peso." onClose={() => setCopyOf(null)} onCreate={duplicate} />
      <NewItem open={creating} title="Nueva rutina" label="¿Cómo se llama la rutina?" placeholder="Pecho y espalda, piernas, cardio…" onClose={() => setCreating(false)} onCreate={create} />
    </div>
  )
}
