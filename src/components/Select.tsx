import { Check, ChevronDown, Search } from 'lucide-react'
import { Children, isValidElement, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type Opcion = { value: string; label: string; disabled: boolean }
type Cambio = { target: { value: string }; currentTarget: { value: string } }

type Props = {
  value: string | number
  onChange: (e: Cambio) => void
  children: ReactNode
  className?: string
  style?: CSSProperties
  id?: string
  disabled?: boolean
  title?: string
  'aria-label'?: string
}

const texto = (n: ReactNode): string => {
  if (n == null || typeof n === 'boolean') return ''
  if (typeof n === 'string' || typeof n === 'number') return String(n)
  if (Array.isArray(n)) return n.map(texto).join('')
  if (isValidElement(n)) return texto((n.props as { children?: ReactNode }).children)
  return ''
}

const leer = (children: ReactNode): Opcion[] => {
  const out: Opcion[] = []
  const ir = (n: ReactNode) => {
    Children.forEach(n, (c) => {
      if (!isValidElement(c)) return
      const el = c as ReactElement<{ value?: string | number; children?: ReactNode; disabled?: boolean }>
      if (el.type === 'option') {
        const label = texto(el.props.children)
        out.push({ value: el.props.value != null ? String(el.props.value) : label, label, disabled: Boolean(el.props.disabled) })
      } else ir(el.props.children)
    })
  }
  ir(children)
  return out
}

const sinTildes = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function Select({ value, onChange, children, className = '', style, id, disabled, title, 'aria-label': ariaLabel }: Props) {
  const opciones = useMemo(() => leer(children), [children])
  const actual = String(value)
  const elegida = opciones.find((o) => o.value === actual)
  const [abierta, setAbierta] = useState(false)
  const [filtro, setFiltro] = useState('')
  const [activa, setActiva] = useState(0)
  const [pos, setPos] = useState<{ left: number; width: number; top?: number; bottom?: number; max: number } | null>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const lista = useRef<HTMLUListElement>(null)
  const buscador = useRef<HTMLInputElement>(null)
  const listaId = useId()
  const conBuscador = opciones.length > 12
  const visibles = useMemo(() => {
    const f = sinTildes(filtro.trim())
    return f ? opciones.filter((o) => sinTildes(o.label).includes(f)) : opciones
  }, [opciones, filtro])

  const medir = () => {
    const b = boton.current
    if (!b) return
    const r = b.getBoundingClientRect()
    const abajo = window.innerHeight - r.bottom - 12
    const arriba = r.top - 12
    const width = Math.max(r.width, Math.min(280, window.innerWidth - 24))
    const left = Math.min(Math.max(12, r.left), window.innerWidth - width - 12)
    if (abajo >= 240 || abajo >= arriba) setPos({ left, width, top: r.bottom + 6, max: Math.min(360, abajo) })
    else setPos({ left, width, bottom: window.innerHeight - r.top + 6, max: Math.min(360, arriba) })
  }

  const abrir = () => {
    if (disabled) return
    setFiltro('')
    const i = opciones.findIndex((o) => o.value === actual)
    setActiva(i < 0 ? 0 : i)
    medir()
    setAbierta(true)
  }

  const cerrar = (volver = true) => {
    setAbierta(false)
    if (volver) boton.current?.focus({ preventScroll: true })
  }

  const elegir = (o: Opcion) => {
    if (o.disabled) return
    cerrar()
    if (o.value !== actual) onChange({ target: { value: o.value }, currentTarget: { value: o.value } })
  }

  useLayoutEffect(() => {
    if (!abierta) return
    if (conBuscador) buscador.current?.focus({ preventScroll: true })
    else lista.current?.focus({ preventScroll: true })
  }, [abierta, conBuscador])

  useEffect(() => {
    if (!abierta) return
    const fuera = (e: PointerEvent) => {
      const t = e.target as Node
      if (lista.current?.parentElement?.contains(t) || boton.current?.contains(t)) return
      cerrar(false)
    }
    const mover = () => medir()
    document.addEventListener('pointerdown', fuera, true)
    window.addEventListener('resize', mover)
    window.addEventListener('scroll', mover, true)
    return () => {
      document.removeEventListener('pointerdown', fuera, true)
      window.removeEventListener('resize', mover)
      window.removeEventListener('scroll', mover, true)
    }
  }, [abierta])

  useEffect(() => {
    if (!abierta) return
    lista.current?.querySelector<HTMLElement>(`[data-i="${activa}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [activa, abierta])

  const tecla = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); return }
    if (e.key === 'Tab') { cerrar(false); return }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiva((i) => Math.min(visibles.length - 1, i + 1)); return }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActiva((i) => Math.max(0, i - 1)); return }
    if (e.key === 'Home') { e.preventDefault(); setActiva(0); return }
    if (e.key === 'End') { e.preventDefault(); setActiva(visibles.length - 1); return }
    if (e.key === 'Enter') { e.preventDefault(); const o = visibles[activa]; if (o) elegir(o); return }
    if (!conBuscador && e.key.length === 1) {
      const k = sinTildes(e.key)
      const i = visibles.findIndex((o, n) => n > activa && sinTildes(o.label).startsWith(k))
      const j = i >= 0 ? i : visibles.findIndex((o) => sinTildes(o.label).startsWith(k))
      if (j >= 0) setActiva(j)
    }
  }

  const teclaBoton = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); abrir() }
  }

  return (
    <>
      <button
        ref={boton}
        id={id}
        type="button"
        className={`field sel ${className}`}
        style={style}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={abierta}
        aria-controls={abierta ? listaId : undefined}
        aria-label={ariaLabel ? `${ariaLabel}: ${elegida?.label || 'sin elegir'}` : undefined}
        title={title ?? 'Abre la lista para elegir otra opción'}
        onClick={() => (abierta ? cerrar() : abrir())}
        onKeyDown={teclaBoton}
      >
        <span className={`sel-txt ${elegida?.value === '' ? 'is-vacio' : ''}`}>{elegida?.label || '—'}</span>
        <ChevronDown size={16} aria-hidden className={`sel-flecha ${abierta ? 'is-arriba' : ''}`} />
      </button>
      {abierta && pos && createPortal(
        <div className="sel-pop" style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.max }} onKeyDown={tecla}>
          {conBuscador && (
            <label className="sel-buscar">
              <Search size={15} aria-hidden />
              <span className="sr-only">Buscar en la lista</span>
              <input ref={buscador} value={filtro} onChange={(e) => { setFiltro(e.target.value); setActiva(0) }} placeholder="Buscar…" autoComplete="off" aria-controls={listaId} aria-activedescendant={visibles[activa] ? `${listaId}-${activa}` : undefined} />
            </label>
          )}
          <ul ref={lista} id={listaId} role="listbox" tabIndex={-1} className="sel-lista" aria-label={ariaLabel} aria-activedescendant={!conBuscador && visibles[activa] ? `${listaId}-${activa}` : undefined}>
            {visibles.map((o, i) => (
              <li
                key={`${o.value}-${i}`}
                id={`${listaId}-${i}`}
                data-i={i}
                role="option"
                aria-selected={o.value === actual}
                aria-disabled={o.disabled || undefined}
                className={`sel-op ${i === activa ? 'is-activa' : ''} ${o.value === actual ? 'is-elegida' : ''} ${o.value === '' ? 'is-vacio' : ''}`}
                onPointerMove={() => i !== activa && setActiva(i)}
                onClick={() => elegir(o)}
              >
                <span>{o.label || '—'}</span>
                {o.value === actual && <Check size={15} aria-hidden />}
              </li>
            ))}
            {visibles.length === 0 && <li className="sel-nada" role="presentation">No hay nada con «{filtro}»</li>}
          </ul>
        </div>,
        document.body,
      )}
    </>
  )
}
