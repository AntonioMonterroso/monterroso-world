import { Check as CheckIcon, ChevronDown, ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { currentMonth, monthLabel, shiftMonth } from '../lib/projects'
import Sheet from './Sheet'

const spring = { type: 'spring', bounce: 0, duration: 0.38 } as const

export function PageHeader({ eyebrow, title, sub, action }: { eyebrow?: string; title: string; sub?: ReactNode; action?: ReactNode }) {
  return (
    <header className="page-head">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="font-display">{title}</h1>
        {sub && <p className="page-sub">{sub}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  )
}

export type NavTab = { to: string; label: string; end?: boolean; active?: boolean; icon?: LucideIcon; hint?: string; group?: string }

export function SegNav({ label, tabs, className = '' }: { label: string; tabs: NavTab[]; className?: string }) {
  const id = useId()
  const calm = useReducedMotion()
  const [menu, setMenu] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => {
    setMenu(false)
  }, [pathname])

  const isOn = (t: NavTab) => t.active ?? (t.end ? pathname.replace(/\/$/, '') === t.to : pathname === t.to || pathname.startsWith(t.to + '/'))
  const big = tabs.length >= 6 && tabs.some((t) => t.icon)
  if (big) {
    const current = tabs.filter(isOn).sort((a, b) => b.to.length - a.to.length)[0] ?? tabs[0]
    const Icon = current.icon
    const groups = [...new Set(tabs.map((t) => t.group ?? ''))]
    return (
      <>
        <button type="button" className={`menu-btn ${className}`} onClick={() => setMenu(true)} aria-haspopup="dialog" aria-label={`${label}: ${current.label}. Abrir el menú de secciones`}>
          {Icon && <span className="menu-btn-ico" aria-hidden><Icon size={18} /></span>}
          <span className="menu-btn-main"><span className="menu-btn-cap">{label}</span><span className="menu-btn-title">{current.label}</span></span>
          <span className="menu-btn-more">Secciones <ChevronDown size={16} aria-hidden /></span>
        </button>
        <Sheet open={menu} title={label} onClose={() => setMenu(false)}>
          <nav aria-label={`Secciones de ${label}`} className="grid gap-5">
            {groups.map((g) => (
              <div key={g || 'all'}>
                {g && <p className="menu-group">{g}</p>}
                <div className="menu-grid">
                  {tabs.filter((t) => (t.group ?? '') === g).map((t) => {
                    const TI = t.icon
                    return (
                      <NavLink key={t.to} to={t.to} end={t.end} className={`menu-tile ${t === current ? 'is-on' : ''}`} onClick={() => setMenu(false)}>
                        {TI && <span className="menu-tile-ico" aria-hidden><TI size={18} /></span>}
                        <span className="menu-tile-title">{t.label}</span>
                        {t.hint && <span className="menu-tile-hint">{t.hint}</span>}
                      </NavLink>
                    )
                  })}
                </div>
              </div>
            ))}
          </nav>
        </Sheet>
      </>
    )
  }
  return (
    <nav aria-label={label} className={`seg seg-nav ${className}`}>
      {tabs.map((t) => {
        const TI = t.icon
        return (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `seg-item ${(t.active ?? isActive) ? 'is-on' : ''}`} aria-current={t.active === undefined ? undefined : t.active ? 'page' : undefined}>
            {({ isActive }) => (
              <>
                {(t.active ?? isActive) && <motion.span layoutId={id} className="seg-thumb" transition={calm ? { duration: 0 } : spring} aria-hidden />}
                <span className="seg-label">{TI && <TI size={15} aria-hidden />}{t.label}</span>
              </>
            )}
          </NavLink>
        )
      })}
    </nav>
  )
}

export function TabOutlet({ tabs }: { tabs?: { to: string }[] }) {
  const { pathname } = useLocation()
  const idx = tabs ? tabs.reduce((best, t, i) => (pathname === t.to || pathname.startsWith(t.to + '/') ? (best < 0 || t.to.length >= tabs[best].to.length ? i : best) : best), -1) : -1
  const prev = useRef(idx)
  const dir = idx < 0 || prev.current < 0 ? 0 : Math.sign(idx - prev.current)
  useEffect(() => { prev.current = idx }, [idx])
  return <div key={pathname} className="tab-in" style={{ '--dx': `${dir * 14}px` } as React.CSSProperties}><Outlet /></div>
}

export function Segmented<T extends string>({ label, value, options, onChange, tone }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; tone?: string }) {
  const id = useId()
  const calm = useReducedMotion()
  return (
    <div role="group" aria-label={label} className="seg" style={tone ? ({ '--seg-tone': tone } as React.CSSProperties) : undefined}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)} className="seg-item">
          {value === o.id && <motion.span layoutId={id} className="seg-thumb" transition={calm ? { duration: 0 } : spring} aria-hidden />}
          <span className="seg-label">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

export function MonthStepper({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  return (
    <div className="stepper">
      <button className="stepper-btn" onClick={() => onChange(shiftMonth(month, -1))} aria-label="Mes anterior"><ChevronLeft size={18} aria-hidden /></button>
      <h2 className="stepper-label" aria-live="polite">{monthLabel(month)}</h2>
      <button className="stepper-btn" onClick={() => onChange(shiftMonth(month, 1))} aria-label="Mes siguiente"><ChevronRight size={18} aria-hidden /></button>
      {month !== currentMonth() && <button className="stepper-today" onClick={() => onChange(currentMonth())}>Hoy</button>}
    </div>
  )
}

export function Group({ title, aside, footer, children, className = '' }: { title?: ReactNode; aside?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`group-sec ${className}`}>
      {(title || aside) && <div className="group-head"><h3>{title}</h3>{aside && <span>{aside}</span>}</div>}
      <ul className="group-list">{children}</ul>
      {footer && <p className="group-foot">{footer}</p>}
    </section>
  )
}

type RowProps = {
  title: ReactNode
  sub?: ReactNode
  tone?: string
  icon?: ReactNode
  value?: ReactNode
  valueTone?: 'pos' | 'neg' | 'soft'
  to?: string
  onClick?: () => void
  chevron?: boolean
  muted?: boolean
  trailing?: ReactNode
  children?: ReactNode
}

export function Row({ title, sub, tone, icon, value, valueTone, to, onClick, chevron, muted, trailing, children }: RowProps) {
  const body = (
    <>
      {(icon || tone) && <span className="row-ico" style={tone ? ({ '--ico': tone } as React.CSSProperties) : undefined} aria-hidden>{icon ?? <i />}</span>}
      <span className="row-main"><span className="row-title" style={muted ? { color: 'var(--ink-faint)' } : undefined}>{title}</span>{sub && <span className="row-sub">{sub}</span>}</span>
      {value !== undefined && <span className={`row-value ${valueTone ?? ''}`}>{value}</span>}
      {(chevron ?? Boolean(to || onClick)) && <ChevronRight size={16} aria-hidden className="row-chev" />}
    </>
  )
  return (
    <li className={`row ${trailing ? 'row-split' : ''}`}>
      {to ? <Link to={to} className="row-hit">{body}</Link> : onClick ? <button type="button" onClick={onClick} className="row-hit">{body}</button> : <div className="row-hit">{body}</div>}
      {trailing && <span className="row-trail">{trailing}</span>}
      {children}
    </li>
  )
}

export function Stat({ label, value, tone, note }: { label: string; value: ReactNode; tone?: 'pos' | 'neg'; note?: ReactNode }) {
  return (
    <div className="stat">
      <p className="stat-label">{label}</p>
      <p className={`stat-value ${tone ?? ''}`}>{value}</p>
      {note && <p className="stat-note">{note}</p>}
    </div>
  )
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className="switch" data-on={checked}>
      <span aria-hidden />
    </button>
  )
}

export function Chk({ on, tone = 'var(--accent)' }: { on: boolean; tone?: string }) {
  return <span className="chk" data-on={on} style={{ ['--chk' as string]: tone }}><CheckIcon size={13} strokeWidth={3} aria-hidden /></span>
}
