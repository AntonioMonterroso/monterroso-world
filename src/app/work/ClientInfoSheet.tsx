import { useEffect, useRef, useState } from 'react'
import Sheet from '../../components/Sheet'
import type { ClientInfo } from '../../lib/clientNotes'

const EMPTY: ClientInfo = { name: '', rubro: '', phone: '', email: '', nit: '' }

/** Crear o editar un cliente en un solo formulario: nombre, rubro, WhatsApp, correo y NIT. Solo guarda al confirmar. */
export default function ClientInfoSheet({ open, mode, initial, taken, onSave, onClose }: {
  open: boolean
  mode: 'create' | 'edit'
  initial?: ClientInfo
  /** Devuelve el nombre del otro cliente si el nombre escrito ya está en uso. */
  taken: (name: string) => string | null
  onSave: (info: ClientInfo) => Promise<void> | void
  onClose: () => void
}) {
  const [v, setV] = useState<ClientInfo>(EMPTY)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const first = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!open) return
    setV(initial ?? EMPTY); setErr(''); setBusy(false)
    const t = setTimeout(() => first.current?.focus(), 80)
    return () => clearTimeout(t)
  }, [open, initial])

  const set = (k: keyof ClientInfo) => (e: React.ChangeEvent<HTMLInputElement>) => setV((x) => ({ ...x, [k]: e.target.value }))
  const other = v.name.trim() ? taken(v.name) : null
  const ok = v.name.trim().length > 0 && !other

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ok || busy) return
    setBusy(true); setErr('')
    try { await onSave({ ...v, name: v.name.trim() }) } catch { setErr('No se pudo guardar. Intenta otra vez.'); setBusy(false) }
  }

  return (
    <Sheet open={open} title={mode === 'create' ? 'Nuevo cliente' : 'Editar cliente'} onClose={onClose}>
      <form className="grid gap-4" onSubmit={submit}>
        <label className="grid gap-2 text-sm">Nombre del cliente
          <input ref={first} className="field" value={v.name} maxLength={200} onChange={set('name')} placeholder="Barbería Imperio" autoComplete="off" />
        </label>
        {other && <p role="alert" className="-mt-2 text-sm" style={{ color: 'var(--aviso-texto)' }}>Ya tienes un cliente llamado «{other}». Usa otro nombre o ábrelo desde la lista.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-2 text-sm">Rubro
            <input className="field" value={v.rubro} maxLength={60} onChange={set('rubro')} placeholder="Barbería, pastelería…" />
          </label>
          <label className="grid gap-2 text-sm">WhatsApp
            <input className="field" inputMode="tel" value={v.phone} maxLength={30} onChange={set('phone')} placeholder="5555 1234" autoComplete="off" />
          </label>
          <label className="grid gap-2 text-sm">Correo
            <input className="field" type="email" inputMode="email" value={v.email} maxLength={120} onChange={set('email')} placeholder="nombre@correo.com" autoComplete="off" />
          </label>
          <label className="grid gap-2 text-sm">NIT
            <input className="field" value={v.nit} maxLength={30} onChange={set('nit')} placeholder="CF o 1234567-8" autoComplete="off" />
          </label>
        </div>
        <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>
          {mode === 'create' ? 'Después le asignas sus trabajos desde su ficha.' : 'Si cambias el nombre, se cambia en todos sus trabajos.'} El WhatsApp, correo y NIT son solo para ti.
        </p>
        {err && <p role="alert" className="text-sm" style={{ color: 'var(--aviso-texto)' }}>{err}</p>}
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-primary" disabled={!ok || busy}>{busy ? 'Guardando…' : mode === 'create' ? 'Crear cliente' : 'Guardar cambios'}</button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </Sheet>
  )
}
