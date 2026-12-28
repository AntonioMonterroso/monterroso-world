import { ChevronRight, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export const HubStat = ({ label, value }: { label: string; value: string }) => (
  <div className="hub-stat"><span className="hub-stat-label">{label}</span><span className="hub-stat-value">{value}</span></div>
)

export function HubCard({ to, icon: Icon, title, sub, children }: { to: string; icon: LucideIcon; title: string; sub: string; children?: ReactNode }) {
  return (
    <Link to={to} className="hub-card" title={`Abrir ${title}`}>
      <span className="hub-head">
        <span className="hub-ico" aria-hidden><Icon size={22} /></span>
        <span className="min-w-0 flex-1"><span className="hub-title">{title}</span><span className="hub-sub">{sub}</span></span>
        <ChevronRight size={20} aria-hidden style={{ color: 'var(--tinta-suave)' }} />
      </span>
      {children && <span className="hub-stats">{children}</span>}
    </Link>
  )
}

export function HubTile({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
  return <Link to={to} className="hub-tile" title={`Abrir ${label}`}><span className="hub-ico" aria-hidden><Icon size={20} /></span><span className="font-semibold">{label}</span></Link>
}

export function HubHeader({ eyebrow, title, sub }: { eyebrow: string; title: string; sub: string }) {
  return (
    <header className="mb-1">
      <p className="etq">{eyebrow}</p>
      <h1 className="font-display text-4xl">{title}</h1>
      <p className="page-sub">{sub}</p>
    </header>
  )
}
