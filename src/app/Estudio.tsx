import { BookOpen, Briefcase, Compass, FileText, Music, Send } from 'lucide-react'
import { useMemo } from 'react'
import { HubCard, HubHeader, HubStat, HubTile } from '../components/Hub'
import { currentMonth, money, summarizeMonth, useProjects } from '../lib/projects'
import { useTable } from '../lib/table'

export default function Estudio() {
  const work = useProjects()
  const quotes = useTable<{ id: string; status: string }>('quotes', { col: 'created_at', asc: false })
  const songs = useTable<{ id: string }>('songs', { col: 'created_at', asc: false })
  const practice = useTable<{ id: string; practiced_on: string }>('practice_logs', { col: 'practiced_on', asc: false })
  const month = currentMonth()
  const pending = useMemo(() => summarizeMonth(work.projects, work.payments, month).GTQ?.pending ?? 0, [work.projects, work.payments, month])
  const active = work.projects.filter((p) => p.status === 'active' || p.status === 'review').length
  const openQuotes = quotes.rows.filter((q) => q.status === 'draft' || q.status === 'sent').length
  const days = new Set(practice.rows.filter((p) => p.practiced_on.startsWith(month)).map((p) => p.practiced_on)).size

  return (
    <div className="grid gap-4">
      <HubHeader eyebrow="Tu taller" title="Estudio" sub="Tu trabajo con clientes y tu música, en un solo lugar." />
      <div className="hub-grid">
        <HubCard to="/app/trabajo" icon={Briefcase} title="Trabajo" sub="Clientes, cobros y propuestas">
          <HubStat label="Por cobrar" value={money(pending)} /><HubStat label="Activos" value={String(active)} /><HubStat label="Propuestas" value={String(openQuotes)} />
        </HubCard>
        <HubCard to="/app/musica" icon={Music} title="Música" sub="Canciones, setlists y práctica">
          <HubStat label="Canciones" value={String(songs.rows.length)} /><HubStat label="Días de práctica" value={String(days)} />
        </HubCard>
      </div>
      <div className="hub-tiles">
        <HubTile to="/app/trabajo/propuestas" icon={FileText} label="Propuestas" />
        <HubTile to="/app/envios" icon={Send} label="Envíos" />
        <HubTile to="/app/pulpito" icon={BookOpen} label="Púlpito" />
        <HubTile to="/app/descubrir/portafolio" icon={Compass} label="Portafolio" />
      </div>
    </div>
  )
}
