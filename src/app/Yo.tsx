import { Bell, Droplets, Home, KeyRound, Minus, Moon, Palette, Play, Plus, Settings, ShoppingBag } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { HubTile } from '../components/Hub'
import { useAuth } from '../lib/auth'
import { SLEEP_GOAL, WATER_GOAL, sessionsInLast, weightChange, type BodyMetric, type HealthDay, type Workout, type WorkoutItem } from '../lib/fitness'
import { step, useHabitExtras } from '../lib/habitExtra'
import { weekDone, type Habit, type HabitLog } from '../lib/habits'
import { rankRecipes, type PantryItem, type Recipe } from '../lib/kitchen'
import { supabase } from '../lib/supabase'
import { useTable } from '../lib/table'
import { localISO } from '../lib/time'

const fmtDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '')

export default function Yo() {
  const { session } = useAuth()
  const habits = useTable<Habit>('habits', { col: 'position', asc: true })
  const hlogs = useTable<HabitLog>('habit_logs', { col: 'day', asc: false })
  const recipes = useTable<Recipe>('recipes', { col: 'title', asc: true })
  const pantry = useTable<PantryItem>('pantry_items', { col: 'name', asc: true })
  const workouts = useTable<Workout>('workouts', { col: 'created_at', asc: true })
  const items = useTable<WorkoutItem>('workout_items', { col: 'position', asc: true })
  const logs = useTable<{ id: string; performed_on: string; title: string; partner_id: string | null }>('workout_logs', { col: 'performed_on', asc: false })
  const health = useTable<HealthDay>('health_days', { col: 'day', asc: false })
  const metrics = useTable<BodyMetric>('body_metrics', { col: 'measured_on', asc: false })
  const [now] = useState(() => new Date())
  const [err, setErr] = useState('')
  const today = localISO(now)
  const hx = useHabitExtras(today)

  const week7 = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - 6 + i); return localISO(d) }), [now])
  const act = habits.rows.filter((h) => !h.archived)
  const isDone = (h: Habit, d = today) => hlogs.rows.some((l) => l.habit_id === h.id && l.day === d)
  const doneN = act.filter((h) => isDone(h)).length
  const toggle = async (h: Habit) => {
    const ex = hlogs.rows.find((l) => l.habit_id === h.id && l.day === today)
    const per = hx.all[h.id]?.perDay ?? 1
    if (per > 1) {
      const r = ex ? { count: 0, done: false } : step(hx.all[h.id], today, 1)
      hx.setCount(h.id, today, r.count)
      if (r.done && !ex) await hlogs.add({ habit_id: h.id, day: today })
      else if (!r.done && ex) await hlogs.remove(ex.id)
      return
    }
    if (ex) await hlogs.remove(ex.id); else await hlogs.add({ habit_id: h.id, day: today })
  }

  const mine = logs.rows.filter((l) => l.partner_id === null)
  const trained = new Set(mine.map((l) => l.performed_on))
  const weekN = sessionsInLast(mine, today, 7)
  const monthN = mine.filter((l) => l.performed_on.startsWith(today.slice(0, 7))).length
  const todays = workouts.rows.filter((w) => w.days.includes(now.getDay()))
  const pick = todays.find((w) => !mine.some((l) => l.performed_on === today && l.title === w.title)) ?? todays[0]
  const pickN = pick ? items.rows.filter((i) => i.workout_id === pick.id).length : 0
  const lastLog = mine[0]

  const todayRow = health.rows.find((h) => h.day === today)
  const water = todayRow?.water_glasses ?? 0
  const setWater = async (n: number) => {
    const { error } = await supabase.from('health_days').upsert({ user_id: session?.user.id, day: today, water_glasses: n, sleep_hours: todayRow?.sleep_hours ?? null }, { onConflict: 'user_id,day' })
    setErr(error ? 'No se guardó el agua. Intenta de nuevo.' : '')
    if (!error) await health.reload()
  }
  const lastW = metrics.rows[0]
  const change = weightChange(metrics.rows)

  const ranked = useMemo(() => rankRecipes(recipes.rows, pantry.rows), [recipes.rows, pantry.rows])
  const ready = ranked.filter((x) => x.miss.length === 0)
  const toBuy = pantry.rows.filter((p) => !p.have).length

  return (
    <div className="grid gap-4">
      <header>
        <h1 className="font-display text-4xl">Yo</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--tinta-suave)' }}>Tu cuerpo, tus hábitos y tu casa.</p>
      </header>

      {err && <p role="alert" className="rounded-2xl px-4 py-3 text-sm" style={{ background: 'var(--marca-suave)' }}>{err}</p>}

      <div className="hoy-w">
        <div className="hoy-w-col">
          <section className="w-card" aria-labelledby="hab-t" data-o="1">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="w-eyebrow">Hábitos de hoy</p>
                <h2 id="hab-t" className="mt-1 font-display text-2xl leading-tight">{act.length ? `${doneN} de ${act.length} hechos` : 'Sin hábitos todavía'}</h2>
              </div>
              <Link to="/app/mente" className="text-sm font-semibold underline" title="Abrir Hábitos">Ver todo</Link>
            </div>
            {act.length > 0 && <div className="w-barra mt-3" aria-hidden><span style={{ width: `${(doneN / act.length) * 100}%` }} /></div>}
            {act.length ? (
              <div className="mt-2 grid gap-1.5">
                {act.slice(0, 6).map((h) => {
                  const done = isDone(h)
                  return (
                    <button key={h.id} type="button" className="w-habito" aria-pressed={done} onClick={() => void toggle(h)} title={`${done ? `Desmarcar ${h.name} de hoy` : `Marcar ${h.name} hoy`} · ${weekDone(h.id, hlogs.rows, today)}/${h.target_per_week} esta semana`}>
                      <span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold">{h.name}</span><span className="flex-none text-xs" style={{ color: 'var(--tinta-suave)' }}>{weekDone(h.id, hlogs.rows, today)}/{h.target_per_week}</span></span>
                      <span className="w-cuadros w-cuadros-hab" aria-hidden>{week7.map((d) => <i key={d} className={`${isDone(h, d) ? 'on' : ''}${d === today ? ' hoy' : ''}`} />)}</span>
                    </button>
                  )
                })}
              </div>
            ) : <p className="mt-2 text-sm" style={{ color: 'var(--tinta-suave)' }}>Agrega uno en Hábitos y lo marcas aquí cada día.</p>}
          </section>

          <section className="w-card" aria-labelledby="eje-t" data-o="3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="w-eyebrow">Ejercicio</p>
                <h2 id="eje-t" className="mt-1 font-display text-2xl leading-tight">{weekN} {weekN === 1 ? 'sesión' : 'sesiones'} esta semana</h2>
                <p className="mt-1 text-sm" style={{ color: 'var(--tinta-suave)' }}>{monthN} este mes{lastLog ? ` · última: ${lastLog.performed_on === today ? 'hoy' : fmtDate(lastLog.performed_on)}` : ''}</p>
              </div>
              <Link to="/app/ejercicio/historial" className="text-sm font-semibold underline" title="Abrir Historial">Historial</Link>
            </div>
            <div className="w-cuadros w-cuadros-hab mt-3" aria-hidden>{week7.map((d) => <i key={d} className={`${trained.has(d) ? 'on' : ''}${d === today ? ' hoy' : ''}`} />)}</div>
            {pick ? (
              <div className="w-tarea mt-2">
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{pick.title}</span><span className="block text-sm" style={{ color: 'var(--tinta-suave)' }}>Hoy toca · {pickN} {pickN === 1 ? 'ejercicio' : 'ejercicios'}</span></span>
                <Link to={`/app/ejercicio/entrenar/${pick.id}`} className="btn btn-primary !min-h-10 flex-none" title={`Empezar ${pick.title}`}><Play size={16} aria-hidden /> Entrenar</Link>
              </div>
            ) : (
              <p className="mt-3 text-sm" style={{ color: 'var(--tinta-suave)' }}>{workouts.rows.length ? 'Hoy no tienes rutina asignada. ' : ''}<Link to="/app/ejercicio" className="font-semibold underline" title="Abrir Rutinas">{workouts.rows.length ? 'Ver rutinas' : 'Arma tu primera rutina'}</Link></p>
            )}
          </section>
        </div>

        <div className="hoy-w-col">
          <div className="w-grid" data-o="2">
            <section className="w-card w-chica" aria-labelledby="agua-t">
              <h2 id="agua-t" className="w-titulo flex items-center gap-1.5"><Droplets size={15} aria-hidden /> Agua</h2>
              <p className="mt-2 font-display text-2xl leading-none">{water}<span className="text-base" style={{ color: 'var(--tinta-suave)' }}> / {WATER_GOAL}</span></p>
              <div className="w-barra mt-2" aria-hidden><span style={{ width: `${Math.min(100, (water / WATER_GOAL) * 100)}%` }} /></div>
              <div className="mt-3 flex gap-2">
                <button type="button" className="w-mini grid flex-1 place-items-center" onClick={() => void setWater(Math.max(0, water - 1))} disabled={water === 0} aria-label="Un vaso menos" title="Un vaso menos"><Minus size={16} aria-hidden /></button>
                <button type="button" className="w-mini grid flex-1 place-items-center" onClick={() => void setWater(Math.min(40, water + 1))} aria-label="Un vaso más" title="Un vaso más"><Plus size={16} aria-hidden /></button>
              </div>
            </section>
            <Link to="/app/ejercicio/cuerpo" className="w-card w-chica" title="Abrir Cuerpo y salud">
              <h2 className="w-titulo">Cuerpo</h2>
              <p className="mt-2 font-display text-2xl leading-none">{lastW ? `${lastW.weight_kg} kg` : '—'}</p>
              <p className="mt-1 text-sm" style={{ color: 'var(--tinta-suave)' }}>{lastW ? (change !== null && change !== 0 ? `${change > 0 ? '+' : ''}${change} kg desde la primera` : 'tu último peso') : 'Anota tu peso'}</p>
              <p className="mt-2 flex items-center gap-1.5 text-sm" style={{ color: 'var(--tinta-suave)' }}><Moon size={14} aria-hidden /> {todayRow?.sleep_hours != null ? `${todayRow.sleep_hours} h de sueño` : `Meta ${SLEEP_GOAL} h de sueño`}</p>
            </Link>
          </div>

          <Link to="/app/cocina" className="w-ahora block" data-o="4" title="Abrir Cocina">
            <p className="w-eyebrow">Cocina</p>
            <h2 className="mt-1 font-display text-2xl leading-tight">{ready.length ? `${ready.length} ${ready.length === 1 ? 'receta lista' : 'recetas listas'}` : recipes.rows.length ? 'Te falta algo para cocinar' : 'Sin recetas todavía'}</h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--tinta-suave)' }}>{ready.length ? `Con lo que tienes: ${ready.slice(0, 2).map((x) => x.r.title).join(', ')}` : recipes.rows.length ? 'Revisa la despensa o la lista de compras.' : 'Guarda tus recetas y ve qué puedes cocinar.'}{toBuy ? ` · ${toBuy} ${toBuy === 1 ? 'cosa se acabó' : 'cosas se acabaron'} en la despensa` : ''}</p>
          </Link>

          <div className="hub-tiles" data-o="5">
            <HubTile to="/app/mente" icon={Home} label="Personal" />
            <HubTile to="/app/compras" icon={ShoppingBag} label="Por comprar" />
            <HubTile to="/app/boveda" icon={KeyRound} label="Privado" />
            <HubTile to="/app/pendientes" icon={Bell} label="Pendientes" />
            <HubTile to="/app/ajustes" icon={Settings} label="Ajustes" />
            <HubTile to="/app/ajustes/apariencia" icon={Palette} label="Apariencia" />
          </div>
        </div>
      </div>
    </div>
  )
}
