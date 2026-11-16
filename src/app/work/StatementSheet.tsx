import { Check, Copy, MessageCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import Sheet from '../../components/Sheet'
import { statementText, type Statement } from '../../lib/clients'
import { waNumber } from '../../lib/clientNotes'
import { money } from '../../lib/projects'

/** Estado de cuenta del cliente: lo pendiente renglón por renglón y el mensaje listo para mandarlo por WhatsApp (se puede retocar antes). */
export default function StatementSheet({ open, name, phone, statement, onClose }: {
  open: boolean
  name: string
  phone: string
  statement: Statement
  onClose: () => void
}) {
  const [text, setText] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => { if (open) { setText(statementText(name, statement)); setCopied(false) } }, [open, name, statement])
  const many = new Set(statement.lines.map((l) => l.projectId)).size > 1
  const url = `https://wa.me/${phone ? waNumber(phone) : ''}?text=${encodeURIComponent(text)}`

  return (
    <Sheet open={open} title="Estado de cuenta" onClose={onClose}>
      {statement.lines.length === 0 ? (
        <p className="text-sm">{name} está al día: no tiene nada pendiente.</p>
      ) : (
        <div className="grid gap-4">
          <ul className="grid gap-1 rounded-2xl p-3 text-sm" style={{ background: 'var(--surface-2)' }}>
            {statement.lines.map((l, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3 py-1">
                <span>{l.concept}{many && <span style={{ color: 'var(--ink-soft)' }}> · {l.title}</span>}{l.late && <span className="ml-2 text-xs font-semibold" style={{ color: 'var(--aviso-texto)' }}>Vencido</span>}</span>
                <span className="tabular-nums whitespace-nowrap">{money(l.amount)}</span>
              </li>
            ))}
            <li className="mt-1 flex items-baseline justify-between gap-3 border-t pt-2 font-semibold" style={{ borderColor: 'var(--borde)' }}>
              <span>Total pendiente</span><span className="tabular-nums whitespace-nowrap">{money(statement.pending)}</span>
            </li>
          </ul>
          <label className="grid gap-2 text-sm">Mensaje (puedes cambiarlo antes de enviarlo)
            <textarea className="field py-3" rows={8} value={text} maxLength={3000} onChange={(e) => setText(e.target.value)} />
          </label>
          {!phone && <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>No tiene WhatsApp guardado: al abrirlo eliges el contacto. Puedes agregarlo con el lápiz de su ficha.</p>}
          <div className="flex flex-wrap gap-3">
            <a className="btn btn-primary" href={url} target="_blank" rel="noreferrer" onClick={onClose}><MessageCircle size={16} aria-hidden /> Enviar por WhatsApp</a>
            <button type="button" className="btn btn-sec" onClick={async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* sin permiso */ } }}>
              {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />} {copied ? 'Copiado' : 'Copiar'}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  )
}
