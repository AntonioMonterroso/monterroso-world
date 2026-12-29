import { BookOpen, Compass, FileText, Send } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { HubTile } from '../components/Hub'
import Cobrado from '../components/Cobrado'
import { monthlyClients, type ClientRow } from '../lib/incoming'
import { currentMonth, money, statusMeta, summarizeMonth, useProjects } from '../lib/projects'
import { useTable } from '../lib/table'
import { localISO } from '../lib/time'

const fmtDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '')

export default function Estudio() {
  const work = useProjects()
  const quotes = useTable<{ id: string; status: string; client_name: string; title: string }>('quotes', { col: 'created_at', asc: false })
  const songs = useTable<{ id: string; status?: string | null }>('songs', { col: 'created_at', asc: false })
  const practice = useTable<{ id: string; practiced_on: string }>('practice_logs', { col: 'practiced_on', asc: false })
  const setlists = useTable<{ id: string; title: string; event_date: string | null; song_ids: string[] }>('setlists', { col: 'created_at', asc: false })
  const [cobro, setCobro] = useState<ClientRow | null>(null)
  const [msg, setMsg] = useState('')
  const [now] = useState(() => new Date())
  const today = localISO(now)
  const month = currentMonth()
  const monthName = now.toLocaleDateString('es', { month: 'long' })

  const rows = useMemo(() => monthlyClients(work.projects, work.payments, month, now), [work.projects, work.payments, month, now])
  const pending = useMemo(() => summarizeMonth(work.projects, work.payments, month).GTQ?.pending ?? 0, [work.projects, work.payments, month])
  const paidN = rows.filter((r) => r.state === 'paid').length
  const late = (r: ClientRow) => r.state === 'late' || r.lateMonths.length > 0
  const toCollect = [...rows].filter((r) => r.state !== 'paid').sort((a, b) => Number(late(b)) - Number(late(a)) || (a.project.billing_day ?? 99) - (b.project.billing_day ?? 99))
  const inProgress = work.projects.filter((p) => p.status === 'active' || p.status === 'review').sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'))
  const drafts = quotes.rows.filter((q) => q.status === 'draft').length
  const sent = quotes.rows.filter((q) => q.status === 'sent').length
  const week7 = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - 6 + i); return localISO(d) }), [now])
  const practiced = new Set(practice.rows.map((p) => p.practiced_on))
  const monthDays = new Set(practice.rows.filter((p) => p.practiced_on.startsWith(month)).map((p) => p.practiced_on)).size
  const nextSet = setlists.rows.filter((s) => s.event_date && s.event_date >= today).sort((a, b) => a.event_date!.localeCompare(b.event_date!))[0]

  return (
    <div className="grid gap-4">
      <header>
        <h1 className="font-display text-4xl">Estudio</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--tinta-suave)' }}>Tu trabajo con clientes y tu música.</p>
      </header>

      {msg && <p role="status" className="rounded-2xl px-4 py-3 text-sm" style={{ background: 'var(--marca-suave)' }}>{msg}</p>}

      <div className="hoy-w">
        <div className="hoy-w-col">
          <section className="w-card" aria-labelledby="cob-t" data-o="1">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="w-eyebrow first-letter:uppercase">Cobros de {monthName}</p>
                <h2 id="cob-t" className="mt-1 font-display text-2xl leading-tight">{rows.length ? `${paidN} de ${rows.length} cobrados` : 'Sin cobros este mes'}</h2>
                {rows.length > 0 && <p className="mt-1 text-sm" style={{ color: 'var(--tinta-suave)' }}>Por cobrar {money(pending)}</p>}
              </div>
              <Link to="/app/trabajo" className="text-sm font-semibold underline" title="Abrir Trabajo">Ver todo</Link>
            </div>
            {rows.length > 0 && <div className="w-cuadros mt-3" aria-hidden>{rows.map((r) => <i key={r.project.id} className={r.state === 'paid' ? 'on' : late(r) ? 'tarde' : ''} />)}</div>}
            {toCollect.length > 0 && (
              <ul className="mt-2">
                {toCollect.slice(0, 4).map((r) => (
                  <li key={r.project.id} className="w-tarea">
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{r.project.client || r.project.title}</span><span className="block text-sm" style={{ color: late(r) ? 'var(--aviso-texto)' : 'var(--tinta-suave)' }}>{late(r) ? 'Atrasado' : r.project.billing_day ? `Día ${r.project.billing_day}` : 'Este mes'} · {money(r.owed || r.fee)}</span></span>
                    <button type="button" className="w-mini" onClick={() => setCobro(r)} title={`Registrar el cobro de ${r.project.client || r.project.title}`}>Ya cobré</button>
                  </li>
                ))}
              </ul>
            )}
            {rows.length > 0 && toCollect.length === 0 && <p className="mt-3 text-sm" style={{ color: 'var(--tinta-suave)' }}>Todo cobrado este mes.</p>}
          </section>

          <section className="w-card" aria-labelledby="proy-t" data-o="3">
            <div className="flex items-center justify-between gap-2"><h2 id="proy-t" className="font-display text-xl">Proyectos en curso</h2><span className="text-sm font-semibold" style={{ color: 'var(--marca)' }}>{inProgress.length}</span></div>
            {inProgress.length ? (
              <ul className="mt-1">
                {inProgress.slice(0, 5).map((p) => {
                  const st = statusMeta(p.status)
                  const done = p.checklist?.filter((c) => c.done).length ?? 0
                  return (
                    <li key={p.id} className="w-tarea">
                      <span className="w-ag-barra" style={{ background: st.color }} aria-hidden />
                      <Link to="/app/trabajo/mes" className="min-w-0 flex-1" title={`Abrir ${p.title}`}><span className="block truncate font-semibold">{p.title}</span><span className="block truncate text-sm" style={{ color: 'var(--tinta-suave)' }}>{[p.client, st.label, p.checklist?.length ? `${done}/${p.checklist.length} tareas` : null, p.due_date ? `entrega ${fmtDate(p.due_date)}` : null].filter(Boolean).join(' · ')}</span></Link>
                    </li>
                  )
                })}
              </ul>
            ) : <p className="mt-2 text-sm" style={{ color: 'var(--tinta-suave)' }}>No hay proyectos en curso.</p>}
          </section>
        </div>

        <div className="hoy-w-col">
          <div className="w-grid" data-o="2">
            <Link to="/app/trabajo/propuestas" className="w-card w-chica" title="Abrir Propuestas">
              <h2 className="w-titulo">Propuestas</h2>
              <p className="mt-2 font-display text-2xl leading-none">{sent}</p>
              <p className="mt-1 text-sm" style={{ color: 'var(--tinta-suave)' }}>esperando respuesta{drafts ? ` · ${drafts} ${drafts === 1 ? 'borrador' : 'borradores'}` : ''}</p>
            </Link>
            <Link to="/app/musica" className="w-card w-chica" title="Abrir Música">
              <h2 className="w-titulo">Práctica</h2>
              <p className="mt-2 font-display text-2xl leading-none">{monthDays} {monthDays === 1 ? 'día' : 'días'}</p>
              <p className="mt-1 text-sm" style={{ color: 'var(--tinta-suave)' }}>este mes · {songs.rows.length} canciones</p>
              <div className="w-cuadros w-cuadros-hab mt-2" aria-hidden>{week7.map((d) => <i key={d} className={`${practiced.has(d) ? 'on' : ''}${d === today ? ' hoy' : ''}`} />)}</div>
            </Link>
          </div>

          <Link to="/app/musica/setlists" className="w-ahora block" data-o="4" title="Abrir Setlists">
            <p className="w-eyebrow">Próxima tocada</p>
            {nextSet ? (
              <>
                <h2 className="mt-1 font-display text-2xl leading-tight">{nextSet.title}</h2>
                <p className="mt-1 text-sm first-letter:uppercase" style={{ color: 'var(--tinta-suave)' }}>{nextSet.event_date === today ? 'Hoy' : fmtDate(nextSet.event_date!)} · {nextSet.song_ids.length} {nextSet.song_ids.length === 1 ? 'canción' : 'canciones'}</p>
              </>
            ) : <p className="mt-1 text-sm" style={{ color: 'var(--tinta-suave)' }}>Sin setlist con fecha. Ponle fecha a uno para verlo aquí.</p>}
          </Link>

          <div className="hub-tiles" data-o="5">
            <HubTile to="/app/trabajo/propuestas" icon={FileText} label="Propuestas" />
            <HubTile to="/app/envios" icon={Send} label="Envíos" />
            <HubTile to="/app/pulpito" icon={BookOpen} label="Púlpito" />
            <HubTile to="/app/descubrir/portafolio" icon={Compass} label="Portafolio" />
          </div>
        </div>
      </div>

      <Cobrado row={cobro} addPayment={work.addPayment} onClose={() => setCobro(null)} onDone={setMsg} />
    </div>
  )
}
