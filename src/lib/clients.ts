import { currentMonth, expectedTotal, monthLabel, monthlyStates, money, receivedOf, setupMonth, setupPaid, type Payment, type Project } from './projects'
import { monthlyClients, type ClientState } from './incoming'

/** Un cliente es el nombre que le pusiste a sus trabajos (o el título del trabajo si no tiene). */
export const clientName = (p: Pick<Project, 'client' | 'title'>) => (p.client?.trim() || p.title).trim()
export const clientKey = (name: string) => name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

export type ClientSummary = {
  key: string
  name: string
  projects: Project[]
  /** Trabajos que siguen abiertos (no cerrados). */
  active: Project[]
  /** Estado del cobro del mes: de su mensualidad, o «none» si no tiene acuerdo de cobro vigente. */
  state: ClientState | 'none'
  fee: number
  owed: number
  /** Todo lo que debe hasta hoy, de todos sus trabajos (incluye el saldo de trabajos de pago único). */
  statement: Statement
}

/** `extra`: clientes creados sin trabajos todavía (llave → nombre); también salen en la lista. */
export function groupClients(projects: Project[], payments: Payment[], month = currentMonth(), today = new Date(), extra: Record<string, { name?: string }> = {}): ClientSummary[] {
  const by = new Map<string, Project[]>()
  for (const p of projects) { const k = clientKey(clientName(p)); by.set(k, [...(by.get(k) ?? []), p]) }
  for (const [k, v] of Object.entries(extra)) if (v.name && !by.has(k)) by.set(k, [])
  return [...by.entries()].map(([key, list]) => {
    if (!list.length) return { key, name: extra[key]?.name ?? key, projects: [], active: [], state: 'none' as const, fee: 0, owed: 0, statement: clientStatement([], payments, today) }
    const rows = monthlyClients(list, payments, month, today)
    const worst: ClientState | 'none' = rows.length === 0 ? 'none' : rows.some((r) => r.state === 'late' || r.lateMonths.length > 0) ? 'late' : rows.some((r) => r.state === 'pending') ? 'pending' : 'paid'
    return {
      key, name: clientName(list[0]), projects: list.sort((a, b) => b.month.localeCompare(a.month)),
      active: list.filter((p) => p.status !== 'closed'),
      state: worst, fee: rows.reduce((s, r) => s + r.fee, 0), owed: rows.reduce((s, r) => s + r.owed, 0), statement: clientStatement(list, payments, today),
    }
  }).sort((a, b) => ({ late: 0, pending: 1, paid: 2, none: 3 }[a.state] - { late: 0, pending: 1, paid: 2, none: 3 }[b.state]) || a.name.localeCompare(b.name, 'es'))
}

// ───────── Estado de cuenta ─────────
const r2 = (n: number) => Math.round(n * 100) / 100

export type StatementLine = { projectId: string; title: string; concept: string; amount: number; late: boolean; period: string | null }
export type Statement = {
  lines: StatementLine[]
  /** Lo que vale todo lo acordado hasta hoy (montos, instalaciones y mensualidades transcurridas). */
  agreed: number
  paid: number
  pending: number
  /** Mensualidades vencidas sin pagar. */
  lateMonths: number
}

/** Lo que el cliente debe hasta hoy, renglón por renglón: saldo de cada trabajo, instalación y cada mensualidad sin pagar. */
export function clientStatement(projects: Project[], payments: Payment[], today = new Date()): Statement {
  const now = currentMonth(today)
  const iso = `${now}-${String(today.getDate()).padStart(2, '0')}`
  const lines: StatementLine[] = []
  let agreed = 0
  let paid = 0
  for (const p of projects) {
    const months = monthlyStates(p, payments, now, today)
    // Un trabajo cerrado ya no genera mensualidades: solo cuenta lo que sí se cobró.
    const open = p.status !== 'closed'
    agreed += open ? expectedTotal(p, now) : r2(Number(p.amount) + Number(p.setup_fee ?? 0) + months.filter((m) => m.paid).length * Number(p.monthly_fee ?? 0))
    paid += receivedOf(p, payments)
    const amount = Number(p.amount)
    if (amount > 0) {
      const got = payments.filter((x) => x.project_id === p.id && x.paid_at && (x.kind ?? 'other') === 'other').reduce((s, x) => s + Number(x.amount), 0)
      const due = r2(amount - got)
      if (due > 0.004) lines.push({ projectId: p.id, title: p.title, concept: got > 0 ? 'Saldo del trabajo' : 'Pago del trabajo', amount: due, late: Boolean(p.due_date && p.due_date < iso), period: null })
    }
    const setup = Number(p.setup_fee ?? 0)
    if (setup > 0 && !setupPaid(p, payments) && setupMonth(p) <= now) lines.push({ projectId: p.id, title: p.title, concept: 'Instalación', amount: setup, late: setupMonth(p) < now, period: null })
    if (open) for (const m of months) if (!m.paid) lines.push({ projectId: p.id, title: p.title, concept: `Mensualidad de ${monthLabel(m.period)}`, amount: Number(p.monthly_fee), late: m.late, period: m.period })
  }
  lines.sort((a, b) => Number(b.late) - Number(a.late) || (a.period ?? '').localeCompare(b.period ?? ''))
  const pending = r2(lines.reduce((s, l) => s + l.amount, 0))
  return { lines, agreed: r2(agreed), paid: r2(paid), pending, lateMonths: lines.filter((l) => l.period && l.late).length }
}

const longDate = (d: Date) => d.toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })

/** Mensaje de WhatsApp con el estado de cuenta: cada renglón pendiente, el total y una despedida amable. */
export function statementText(name: string, st: Statement, today = new Date()) {
  const many = new Set(st.lines.map((l) => l.projectId)).size > 1
  const rows = st.lines.map((l) => `• ${l.concept}${many ? ` (${l.title})` : ''}: ${money(l.amount)}${l.late ? ' · vencido' : ''}`)
  return [
    `Hola ${name}, ¿cómo estás? Te comparto tu estado de cuenta al ${longDate(today)}:`,
    '',
    ...rows,
    '',
    `Total pendiente: ${money(st.pending)}`,
    '',
    'Cuando hagas el pago, me avisas por aquí. ¡Gracias!',
  ].join('\n')
}
