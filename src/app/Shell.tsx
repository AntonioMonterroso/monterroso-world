import { Bell, Briefcase, CalendarDays, CircleUserRound, Loader2, Plus, Search, Settings, Sun, Wallet, Wifi, WifiOff } from 'lucide-react'
import { useOffline } from '../lib/offline'
import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import Globe from '../components/Globe'
import { useAttention } from '../lib/attention'
import { resolveMode, useMode } from '../lib/context'
import { blockApplies, useBlocks } from '../lib/data'
import { localISO } from '../lib/time'
import { sectionOf, sections } from '../lib/sections'
import ErrorBoundary from '../components/ErrorBoundary'
import Anotar, { type Saved } from '../components/Anotar'
import { useTone } from '../lib/tone'
import NotificationActions from './NotificationActions'
import Palette from './Palette'

const TABS = [
  { id: 'hoy', label: 'Hoy', to: '/app', icon: Sun },
  { id: 'agenda', label: 'Agenda', to: '/app/planear', icon: CalendarDays },
  { id: 'estudio', label: 'Estudio', to: '/app/estudio', icon: Briefcase },
  { id: 'dinero', label: 'Dinero', to: '/app/dinero', icon: Wallet },
  { id: 'yo', label: 'Yo', to: '/app/yo', icon: CircleUserRound },
] as const
type Tab = (typeof TABS)[number]['id']
function tabOf(pathname: string, here: string): Tab {
  const p = pathname.replace(/^.*?\/app(?=\/|$)/, '/app')
  if (p.startsWith('/app/estudio')) return 'estudio'
  if (p.startsWith('/app/yo') || p.startsWith('/app/ajustes')) return 'yo'
  if (here === 'trabajo' || here === 'musica') return 'estudio'
  if (here === 'personal' || here === 'privado') return 'yo'
  if (here === 'agenda' || here === 'dinero') return here
  return 'hoy'
}
const isTyping = (t: EventTarget | null) => { const el = t as HTMLElement | null; return Boolean(el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) }

export default function Shell({ onLock, onSignOut }: { onLock: () => void; onSignOut: () => void }) {
  useTone()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [noteInbox, setNoteInbox] = useState<string | null>(null)
  const [saved, setSaved] = useState<Saved | null>(null)
  useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(null), 5000); return () => clearTimeout(t) }, [saved])
  const nav = useNavigate()
  const { pathname } = useLocation()
  const here = sectionOf(pathname).section.id
  const tab = tabOf(pathname, here)
  const tabIdx = TABS.findIndex((t) => t.id === tab)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t) }, [])
  const { blocks } = useBlocks()
  const m = now.getHours() * 60 + now.getMinutes()
  const currentKind = blocks.find((b) => blockApplies(b, localISO(now)) && m >= b.start_min && m < b.end_min)?.kind
  useMode(resolveMode({ pathname, currentKind, hour: now.getHours() }))
  const attention = useAttention(now)
  const net = useOffline()

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((v) => !v); return }
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || document.querySelector('[role=dialog]')) return
      if (e.key.toLowerCase() === 'n') { e.preventDefault(); setNote(true); return }
      const i = Number(e.key)
      if (i >= 1 && i <= TABS.length) nav(TABS[i - 1].to)
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [nav])

  useEffect(() => {
    const h = (e: Event) => { const d = (e as CustomEvent<{ text?: string; inboxId?: string }>).detail; setNoteText(d?.text ?? ''); setNoteInbox(d?.inboxId ?? null); setNote(true) }
    window.addEventListener('mw-anotar', h)
    return () => window.removeEventListener('mw-anotar', h)
  }, [])

  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  useEffect(() => {
    const el = document.documentElement
    el.dataset.sec = tab
    const t = setTimeout(() => document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(el).getPropertyValue('--fondo').trim()), 760)
    return () => clearTimeout(t)
  }, [tab])

  return (
    <div className="app min-h-dvh md:grid md:grid-cols-[250px_1fr]">
      <aside className="side sticky top-0 hidden h-dvh flex-col gap-1 overflow-y-auto p-4 md:flex" style={{ boxShadow: '1px 0 0 var(--sep)' }}>
        <div className="mb-3 flex items-center gap-2 px-2 text-lg font-semibold tracking-tight"><Globe size={28} /> Monterroso World</div>
        <nav aria-label="Secciones" className="grid gap-0.5">
          {TABS.map((t, i) => (
            <Link key={t.id} to={t.to} className="nav-link" title={`Ir a ${t.label}`} aria-current={tab === t.id ? 'page' : undefined}>
              <t.icon size={18} aria-hidden /> {t.label}
              <kbd className="ml-auto text-xs" style={{ color: 'var(--ink-faint)' }}>{i + 1}</kbd>
            </Link>
          ))}
          <div className="side-label">Accesos</div>
          {sections.filter((x) => ['trabajo', 'musica', 'personal', 'privado'].includes(x.id)).map((sec) => (
            <Link key={sec.id} to={sec.to} className="nav-link" title={`Ir a ${sec.label}`} aria-current={here === sec.id ? 'page' : undefined}>
              <sec.icon size={18} aria-hidden /> {sec.label}
              {sec.area && <span className="area-dot" aria-hidden style={{ background: `var(--${sec.area})` }} />}
            </Link>
          ))}
        </nav>
        <div className="mt-auto grid gap-1">
          <button className="btn btn-primary mb-1 w-full" onClick={() => { setNoteText(''); setNote(true) }}><Plus size={18} aria-hidden /> Anotar <kbd className="ml-auto text-xs opacity-60">N</kbd></button>
          <button className="nav-link w-full cursor-pointer" onClick={() => setOpen(true)}><Search size={18} aria-hidden /> Buscar <kbd className="ml-auto text-xs" style={{ color: 'var(--ink-faint)' }}>⌘K</kbd></button>
          <NavLink to="/app/pendientes" className="nav-link"><Bell size={18} aria-hidden /> Pendientes{attention.count > 0 && <span className="nav-badge" aria-label={`${attention.count} pendientes`}>{attention.count}</span>}</NavLink>
          <NavLink to="/app/ajustes" className="nav-link"><Settings size={18} aria-hidden /> Ajustes</NavLink>
        </div>
      </aside>

      <div className="min-w-0 pb-36 md:pb-0">
        <header className="topbar safe-top-sticky sticky top-0 z-10 flex items-center justify-between px-4 pb-2 md:hidden">
          <span className="flex items-center gap-2 text-lg font-semibold tracking-tight"><Globe size={26} /> Monterroso World</span>
          <span className="flex">
            <button className="grid size-11 place-items-center rounded-full" aria-label="Buscar" onClick={() => setOpen(true)}><Search size={20} aria-hidden /></button>
            <NavLink to="/app/pendientes" className="bell grid size-11 place-items-center rounded-full" aria-label={attention.count > 0 ? `Pendientes, ${attention.count}` : 'Pendientes'}><Bell size={20} aria-hidden />{attention.count > 0 && <span className="bell-dot" aria-hidden>{attention.count > 9 ? '9+' : attention.count}</span>}</NavLink>
          </span>
        </header>
        <main className="mx-auto max-w-4xl px-4 py-6 md:px-10 md:py-10"><div key={pathname.split('/').slice(0, 3).join('/')} className="page-in"><ErrorBoundary resetKey={pathname}><Suspense fallback={<div className="grid h-40 place-items-center" aria-busy><Loader2 className="animate-spin" aria-label="Cargando" /></div>}><Outlet /></Suspense></ErrorBoundary></div></main>
      </div>

      <nav aria-label="Principal" className="tabbar-mw md:hidden">
        <span className="tab-pill" aria-hidden style={{ transform: `translateX(${tabIdx * 100}%)` }} />
        {TABS.map((t) => (
          <Link key={t.id} to={t.to} className="tab-mw" title={`Ir a ${t.label}`} aria-current={tab === t.id ? 'page' : undefined}><t.icon size={21} aria-hidden /><span>{t.label}</span></Link>
        ))}
      </nav>
      <button type="button" className="fab-mw2 md:hidden" title="Anotar: gasto, cobro, tarea, idea, evento o hábito" aria-label="Anotar" onClick={() => { setNoteText(''); setNote(true) }}><Plus size={28} aria-hidden /></button>

      <Anotar open={note} initial={noteText} inboxId={noteInbox} onClose={() => { setNote(false); setNoteText(''); setNoteInbox(null) }} onSaved={setSaved} />
      {saved && (
        <div role="status" className="fixed left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full py-1 pr-2 pl-5 text-sm" style={{ bottom: 'calc(10.5rem + env(safe-area-inset-bottom))', background: 'var(--tinta)', color: 'var(--fondo)' }}>
          {saved.label}
          {saved.noUndo ? <span className="min-h-11 pr-3" aria-hidden /> : <button className="min-h-11 rounded-full px-3 font-semibold underline" onClick={() => { const u = saved.undo; setSaved(null); void u() }}>Deshacer</button>}
        </div>
      )}

      {(net.offline || net.pending > 0 || net.sentMsg) && (
        <div role="status" className="fixed top-2 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-sm" style={{ marginTop: 'env(safe-area-inset-top)', background: net.sentMsg ? 'var(--personal-suave)' : 'var(--aviso-suave)', color: net.sentMsg ? 'var(--personal-texto)' : 'var(--aviso-texto)', boxShadow: '0 4px 16px rgba(0,0,0,.18)' }}>
          {net.sentMsg ? <Wifi size={15} aria-hidden /> : <WifiOff size={15} aria-hidden />}
          {net.sentMsg || (net.offline ? `Sin internet${net.pending ? ` · ${net.pending} por enviar` : ''}` : `${net.pending} por enviar…`)}
        </div>
      )}
      <NotificationActions />
      <Palette open={open} onClose={() => setOpen(false)} onLock={onLock} onSignOut={onSignOut} />
    </div>
  )
}
