import { Bell, ChefHat, Dumbbell, Home, KeyRound, Palette, Settings, ShoppingBag } from 'lucide-react'
import { useMemo } from 'react'
import { HubCard, HubHeader, HubStat, HubTile } from '../components/Hub'
import type { Habit, HabitLog } from '../lib/habits'
import { rankRecipes, type PantryItem, type Recipe } from '../lib/kitchen'
import { useTable } from '../lib/table'
import { localISO } from '../lib/time'

export default function Yo() {
  const habits = useTable<Habit>('habits', { col: 'position', asc: true })
  const hlogs = useTable<HabitLog>('habit_logs', { col: 'day', asc: false })
  const recipes = useTable<Recipe>('recipes', { col: 'title', asc: true })
  const pantry = useTable<PantryItem>('pantry_items', { col: 'name', asc: true })
  const workouts = useTable<{ id: string; performed_on: string }>('workout_logs', { col: 'performed_on', asc: false })
  const today = localISO()
  const act = habits.rows.filter((h) => !h.archived)
  const done = act.filter((h) => hlogs.rows.some((l) => l.habit_id === h.id && l.day === today)).length
  const ready = useMemo(() => rankRecipes(recipes.rows, pantry.rows).filter((x) => x.miss.length === 0).length, [recipes.rows, pantry.rows])

  return (
    <div className="grid gap-4">
      <HubHeader eyebrow="Lo tuyo" title="Yo" sub="Tu cuerpo, tus hábitos, tu casa y lo privado." />
      <div className="hub-grid">
        <HubCard to="/app/mente" icon={Home} title="Personal" sub="Hábitos, rutinas y logros">
          <HubStat label="Hábitos hoy" value={act.length ? `${done} de ${act.length}` : '—'} /><HubStat label="Recetas listas" value={String(ready)} />
        </HubCard>
        <HubCard to="/app/ejercicio" icon={Dumbbell} title="Ejercicio" sub="Rutinas, sesión en vivo y progreso">
          <HubStat label="Sesiones este mes" value={String(workouts.rows.filter((w) => w.performed_on.startsWith(today.slice(0, 7))).length)} />
        </HubCard>
      </div>
      <div className="hub-tiles">
        <HubTile to="/app/cocina" icon={ChefHat} label="Cocina" />
        <HubTile to="/app/compras" icon={ShoppingBag} label="Por comprar" />
        <HubTile to="/app/boveda" icon={KeyRound} label="Privado" />
        <HubTile to="/app/pendientes" icon={Bell} label="Pendientes" />
        <HubTile to="/app/ajustes" icon={Settings} label="Ajustes" />
        <HubTile to="/app/ajustes/apariencia" icon={Palette} label="Apariencia" />
      </div>
    </div>
  )
}
