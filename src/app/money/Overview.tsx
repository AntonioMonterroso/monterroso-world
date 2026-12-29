import { Loader2, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { budgetStatus, incomeByArea, lastMonths, loanTotals, monthTotals, spendByCategory, type Budget, type Goal, type Loan, type LoanPayment, type Sub, type Tx } from '../../lib/finance'
import { currentMonth, money, monthLabel, summarizeMonth, useProjects } from '../../lib/projects'
import { MonthStepper, Segmented } from '../../components/ui'
import { dayNum } from '../../lib/recur'
import { useTable } from '../../lib/table'
import { localISO } from '../../lib/time'
import { useBalances } from '../../lib/balances'
import { freeToSpend, upcomingPayments } from '../../lib/free'
import { buildClose, closeNote, loadCloses, saveClose, type Close } from '../../lib/monthClose'
import Sheet from '../../components/Sheet'
import IncomeInsights from '../../components/IncomeInsights'
import { incomingTotals, monthlyClients } from '../../lib/incoming'
import { useTaxonomy } from '../../lib/taxonomy'
import { ErrorBar } from './shared'

function Chart({ data, currency }: { data: { month: string; income: number; expense: number }[]; currency: string }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]))
  const W = 300, H = 120, bw = 14
  const step = W / data.length
  return (
    <svg viewBox={`0 0 ${W} ${H + 22}`} className="w-full" role="img" aria-label={`Ingresos y gastos de los últimos ${data.length} meses en ${currency}: ${data.map((d) => `${monthLabel(d.month)}, ingresos ${money(d.income, currency)}, gastos ${money(d.expense, currency)}`).join('; ')}`}>
      {data.map((d, i) => {
        const x = i * step + step / 2
        const hi = (d.income / max) * H, he = (d.expense / max) * H
        return (
          <g key={d.month}>
            <rect x={x - bw - 1} y={H - hi} width={bw} height={Math.max(hi, 1)} rx="3" fill="var(--pos)" opacity={d.income ? 1 : 0.25} />
            <rect x={x + 1} y={H - he} width={bw} height={Math.max(he, 1)} rx="3" fill="var(--tinta-suave)" opacity={d.expense ? 1 : 0.25} />
            <text x={x} y={H + 16} textAnchor="middle" fontSize="10" fill="var(--ink-faint)">{new Date(d.month + '-01T12:00:00').toLocaleDateString('es', { month: 'short' })}</text>
          </g>
        )
      })}
    </svg>
  )
}

export default function Overview() {
  const txs = useTable<Tx>('fin_transactions', { col: 'tx_date', asc: false })
  const budgets = useTable<Budget>('fin_budgets', { col: 'category', asc: true })
  const subs = useTable<Sub>('subscriptions', { col: 'next_due', asc: true })
  const loans = useTable<Loan>('loans', { col: 'loan_date', asc: false })
  const pays = useTable<LoanPayment>('loan_payments', { col: 'paid_on', asc: true })
  const work = useProjects()
  const [month, setMonth] = useState(currentMonth())
  const [pick, setPick] = useState('')
  const [vista, setVista] = useState<'personal' | 'negocio'>(() => (localStorage.getItem('mw_dinero_vista') === 'negocio' ? 'negocio' : 'personal'))
  useEffect(() => { localStorage.setItem('mw_dinero_vista', vista) }, [vista])
  const goals = useTable<Goal>('savings_goals', { col: 'created_at', asc: true })
  const moves = useTable<{ id: string; amount: number; tx_date: string }>('fin_goal_moves', { col: 'tx_date', asc: false })
  const [closes, setCloses] = useState<Record<string, Close>>({})
  const [closing, setClosing] = useState(false)
  useEffect(() => { void loadCloses().then(setCloses) }, [])
  const tax = useTaxonomy()
  const bals = useBalances()
  const money_ = bals.totals
  const today = localISO()
  const soon = useMemo(() => upcomingPayments(subs.rows, loans.rows, pays.rows, today, 30), [subs.rows, loans.rows, pays.rows, today])
  const inc = useMemo(() => incomingTotals(monthlyClients(work.projects, work.payments, month)), [work.projects, work.payments, month])
  const free = useMemo(() => freeToSpend(money_.available, soon), [money_.available, soon])

  const extra = useMemo(() => work.payments.filter((p) => p.paid_at).map((p) => ({ currency: work.projects.find((x) => x.id === p.project_id)?.currency ?? 'GTQ', amount: Number(p.amount), date: p.paid_at! })), [work.payments, work.projects])

  const totals = useMemo(() => monthTotals(txs.rows, month, extra), [txs.rows, month, extra])
  const currencies = Object.keys(totals)
  const cur = currencies.includes(pick) ? pick : currencies[0] ?? 'GTQ'
  const t = totals[cur]

  const series = useMemo(() => lastMonths(txs.rows, month, 6, cur, extra), [txs.rows, month, cur, extra])
  const byArea = useMemo(() => incomeByArea(txs.rows, month, cur, extra), [txs.rows, month, cur, extra])
  const cats = useMemo(() => spendByCategory(txs.rows, month, cur).slice(0, 5), [txs.rows, month, cur])
  const alerts = useMemo(() => budgetStatus(budgets.rows, txs.rows, month).filter((b) => b.state !== 'ok'), [budgets.rows, txs.rows, month])
  const lt = useMemo(() => loanTotals(loans.rows, pays.rows), [loans.rows, pays.rows])
  const areaRows = useMemo(() => [...tax.areas.map((a) => ({ key: a.key, name: a.name, color: a.color })), ...Object.keys(byArea).filter((k) => !tax.areas.some((a) => a.key === k) && byArea[k] > 0).map((k) => tax.areaMeta(k))], [tax, byArea])
  const areaMax = Math.max(1, ...Object.values(byArea))

  const closeNow = useMemo(() => buildClose({
    month, income: t?.income ?? 0, expense: t?.expense ?? 0,
    saved: moves.rows.filter((m) => m.tx_date.startsWith(month) && Number(m.amount) > 0).reduce((a, m) => a + Number(m.amount), 0),
    pending: summarizeMonth(work.projects, work.payments, month).GTQ?.pending ?? 0, clients: inc.clients, paidClients: inc.paidClients,
  }), [month, t, moves.rows, work.projects, work.payments, inc])
  const closed = closes[month]
  const confirmClose = async () => { await saveClose(closeNow); setCloses((c) => ({ ...c, [month]: closeNow })); setClosing(false) }

  const loading = txs.loading || work.loading
  const empty = currencies.length === 0

  const muted = { color: 'var(--tinta-suave)' }
  const fmtDay = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('es', { day: 'numeric', month: 'short' }).replace(/\./g, '')
  const goalRows = goals.rows.filter((g) => Number(g.target) > 0)
  const catMax = Math.max(1, ...cats.map((c) => c.total))
  const cuadros = monthlyClients(work.projects, work.payments, month)
  const cierre = (
    <button type="button" className="w-card flex w-full items-center justify-between gap-3 text-left" onClick={() => setClosing(true)} title={closed ? `Ver el cierre de ${monthLabel(month)}` : `Cerrar ${monthLabel(month)}`}>
      <span className="min-w-0"><span className="w-titulo block">Cierre del mes</span><span className="mt-1 block text-sm" style={muted}>{closed ? `${monthLabel(month)} cerrado · te sobró ${money(closed.left)}` : `Guarda cómo terminó ${monthLabel(month)}`}</span></span>
      <span className="w-mini">{closed ? 'Ver' : 'Cerrar'}</span>
    </button>
  )

  return (
    <div>
      <header className="mb-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-4xl">Dinero</h1>
          <p className="mt-1 text-sm" style={muted}>{vista === 'personal' ? 'Lo tuyo: cuentas, gastos y ahorro.' : 'Lo que entra por clientes y música.'}</p>
        </div>
        <Link to="/app/dinero/movimientos" className="btn btn-primary flex-none" title="Registrar un ingreso o un gasto"><Plus size={18} aria-hidden /> Nuevo</Link>
      </header>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="w-seg" role="tablist" aria-label="Vista de Dinero">
          {(['personal', 'negocio'] as const).map((v) => <button key={v} type="button" role="tab" aria-selected={vista === v} onClick={() => setVista(v)} title={v === 'personal' ? 'Ver tu dinero personal' : 'Ver el dinero de tu negocio'}>{v === 'personal' ? 'Personal' : 'Negocio'}</button>)}
        </div>
        <MonthStepper month={month} onChange={setMonth} />
      </div>

      <ErrorBar msg={txs.error || work.error || budgets.error || subs.error || loans.error} />
      {currencies.length > 1 && <Segmented label="Moneda" value={cur} onChange={setPick} options={currencies.map((c) => ({ id: c, label: c }))} />}

      {loading ? <div className="grid h-48 place-items-center"><Loader2 className="animate-spin" aria-label="Cargando" /></div> : vista === 'personal' ? (
        <div className="hoy-w">
          <div className="hoy-w-col">
            <section className="w-card" aria-labelledby="libre-t" data-o="1">
              <p id="libre-t" className="w-eyebrow">Libre para gastar</p>
              {bals.accounts.rows.some((a) => !a.archived) ? (
                <>
                  <p className="mt-1 font-display text-4xl" style={{ color: free.free < 0 ? 'var(--aviso-texto)' : 'var(--tinta)', fontVariantNumeric: 'tabular-nums' }}>{money(free.free)}</p>
                  <div className="w-barra mt-3" aria-hidden><span style={{ width: `${money_.available > 0 ? Math.max(0, Math.min(100, (free.free / money_.available) * 100)) : 0}%` }} /></div>
                  <p className="mt-2 text-sm" style={muted}>Tienes {money(money_.available)} en tus cuentas{free.committed > 0 ? <> y vas a pagar {money(free.committed)} en 30 días</> : null}.{bals.inGoals > 0 ? <> Tu ahorro ({money(bals.inGoals)}) ya está aparte.</> : null}</p>
                  <Link to="/app/dinero/cuentas" className="mt-3 grid grid-cols-2 gap-2" title="Ver mis cuentas">
                    {([['En efectivo', money_.cash], ['En bancos', money_.banks + money_.wallets]] as const).map(([k, v]) => <span key={k} className="rounded-[14px] px-3 py-2" style={{ background: 'var(--superficie-2)' }}><span className="block text-xs" style={muted}>{k}</span><span className="block truncate font-semibold" style={{ fontVariantNumeric: 'tabular-nums' }}>{money(v)}</span></span>)}
                  </Link>
                </>
              ) : <p className="mt-2 text-sm" style={muted}>Agrega tus cuentas para saber cuánto te queda libre. <Link to="/app/dinero/cuentas" className="font-semibold underline" title="Agregar cuentas">Agregar cuentas</Link></p>}
            </section>

            <section className="w-card" aria-labelledby="gasto-t" data-o="3">
              <div className="flex items-center justify-between gap-2"><h2 id="gasto-t" className="font-display text-xl">En qué gastas</h2><Link to="/app/dinero/movimientos" className="text-sm font-semibold underline" title="Ver movimientos">Ver todo</Link></div>
              {cats.length ? (
                <ul className="mt-2 grid gap-3">
                  {cats.map((c) => <li key={c.category}><div className="flex justify-between gap-2 text-sm"><span className="font-semibold">{c.category}</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{money(c.total, cur)}</span></div><div className="w-barra mt-1" aria-hidden><span style={{ width: `${(c.total / catMax) * 100}%` }} /></div></li>)}
                </ul>
              ) : <p className="mt-2 text-sm" style={muted}>Sin gastos en {monthLabel(month)}.</p>}
              {alerts.length > 0 && <ul className="mt-3">{alerts.map((a) => <li key={a.budget.id}><Link to="/app/dinero/presupuesto" className="w-tarea" title="Ver límites"><span className="min-w-0 flex-1"><span className="block font-semibold">{a.budget.category}</span><span className="block text-sm" style={{ color: a.state === 'over' ? 'var(--aviso-texto)' : 'var(--tinta-suave)' }}>{a.pct}% del límite · {money(a.spent, a.budget.currency)} de {money(a.budget.limit_amount, a.budget.currency)}</span></span></Link></li>)}</ul>}
            </section>
          </div>

          <div className="hoy-w-col">
            <div className="w-grid" data-o="2">
              <div className="w-card w-chica">
                <h2 className="w-titulo">Gastos del mes</h2>
                <p className="mt-2 font-display text-2xl leading-none" style={{ fontVariantNumeric: 'tabular-nums' }}>{money(t?.expense ?? 0, cur)}</p>
                <p className="mt-1 text-sm" style={muted}>{t ? (t.balance < 0 ? `Gastaste ${money(-t.balance, cur)} más de lo que entró` : `Te sobran ${money(t.balance, cur)}`) : 'Sin movimientos'}</p>
              </div>
              <Link to="/app/dinero/metas" className="w-card w-chica" title="Ver ahorro">
                <h2 className="w-titulo">Ahorro</h2>
                {goalRows.length ? (
                  <>
                    <p className="mt-2 truncate font-semibold">{goalRows[0].title}</p>
                    <p className="text-sm" style={muted}>{money(goalRows[0].saved, goalRows[0].currency)} de {money(goalRows[0].target, goalRows[0].currency)}</p>
                    <div className="w-barra mt-2" aria-hidden><span style={{ width: `${Math.min(100, (Number(goalRows[0].saved) / Number(goalRows[0].target)) * 100)}%` }} /></div>
                  </>
                ) : <p className="mt-2 text-sm" style={muted}>Crea una meta para empezar a apartar.</p>}
              </Link>
            </div>

            <section className="w-card" aria-labelledby="vence-t" data-o="4">
              <div className="flex items-center justify-between gap-2"><h2 id="vence-t" className="font-display text-xl">Por pagar</h2><Link to="/app/dinero/suscripciones" className="text-sm font-semibold underline" title="Ver pagos fijos">Ver todo</Link></div>
              {soon.length ? (
                <ul className="mt-1">
                  {soon.slice(0, 4).map((u, i) => { const n = dayNum(u.date) - dayNum(today); return <li key={`${u.name}-${i}`} className="w-tarea"><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{u.name}</span><span className="block text-sm" style={{ color: n < 0 ? 'var(--aviso-texto)' : 'var(--tinta-suave)' }}>{n < 0 ? `Venció hace ${-n} d` : n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : fmtDay(u.date)}</span></span><span className="font-semibold" style={{ fontVariantNumeric: 'tabular-nums' }}>{money(u.amount)}</span></li> })}
                </ul>
              ) : <p className="mt-2 text-sm" style={muted}>Nada por pagar en los próximos 30 días.</p>}
            </section>

            {Object.values(lt).some((v) => v.owedToMe || v.iOwe) && (
              <Link to="/app/dinero/prestamos" className="w-card block" data-o="5" title="Ver préstamos">
                <h2 className="w-titulo">Préstamos</h2>
                {Object.entries(lt).map(([c, v]) => <p key={c} className="mt-1 text-sm">Me deben <strong>{money(v.owedToMe, c)}</strong> · Debo <strong>{money(v.iOwe, c)}</strong></p>)}
              </Link>
            )}
            <div data-o="6">{cierre}</div>
          </div>
        </div>
      ) : (
        <div className="hoy-w">
          <div className="hoy-w-col">
            <section className="w-card" aria-labelledby="mens-t" data-o="1">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="w-eyebrow">Mensualidades</p>
                  <h2 id="mens-t" className="mt-1 font-display text-2xl leading-tight">{inc.clients ? `Cobrado ${money(inc.collected)} de ${money(inc.fixed)}` : 'Sin mensualidades'}</h2>
                  {inc.clients > 0 && <p className="mt-1 text-sm" style={muted}>{inc.paidClients} de {inc.clients} clientes pagaron{inc.pending > 0 ? ` · faltan ${money(inc.pending)}` : ' · todo cobrado'}</p>}
                </div>
                <Link to="/app/dinero/entra" className="text-sm font-semibold underline" title="Ver clientes">Clientes</Link>
              </div>
              {cuadros.length > 0 && <div className="w-cuadros mt-3" aria-hidden>{cuadros.map((r) => <i key={r.project.id} className={r.state === 'paid' ? 'on' : r.state === 'late' || r.lateMonths.length ? 'tarde' : ''} />)}</div>}
            </section>

            <section className="w-card" aria-labelledby="tend" data-o="3">
              <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="tend" className="font-display text-xl">Últimos 6 meses</h2><span className="text-sm" style={muted}><span style={{ color: 'var(--pos)' }}>●</span> Ingresos &nbsp;<span style={{ color: 'var(--tinta-suave)' }}>●</span> Gastos</span></div>
              <div className="mt-2">{empty ? <p className="text-sm" style={muted}>Registra ingresos y gastos para ver la tendencia.</p> : <Chart data={series} currency={cur} />}</div>
            </section>
          </div>

          <div className="hoy-w-col">
            <div className="w-grid" data-o="2">
              <div className="w-card w-chica">
                <h2 className="w-titulo">Entró este mes</h2>
                <p className="mt-2 font-display text-2xl leading-none" style={{ fontVariantNumeric: 'tabular-nums' }}>{money(t?.income ?? 0, cur)}</p>
                <p className="mt-1 text-sm" style={muted}>con cobros a clientes</p>
              </div>
              <Link to="/app/dinero/entra" className="w-card w-chica" title="Ver lo que falta cobrar">
                <h2 className="w-titulo">Por cobrar</h2>
                <p className="mt-2 font-display text-2xl leading-none" style={{ fontVariantNumeric: 'tabular-nums' }}>{money(closeNow.pending)}</p>
                <p className="mt-1 text-sm" style={muted}>{closeNow.pending > 0 ? 'pendiente este mes' : 'nada pendiente'}</p>
              </Link>
            </div>

            <section className="w-card" aria-labelledby="area-t" data-o="4">
              <h2 id="area-t" className="font-display text-xl">Ingresos por área</h2>
              {Object.values(byArea).some(Boolean) ? (
                <ul className="mt-2 grid gap-3">
                  {areaRows.filter((a) => a.key !== 'personal' || (byArea[a.key] ?? 0) > 0).map((a) => <li key={a.key}><div className="flex justify-between gap-2 text-sm"><span className="font-semibold">{a.name}</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{money(byArea[a.key] ?? 0, cur)}</span></div><div className="w-barra mt-1" aria-hidden><span style={{ width: `${((byArea[a.key] ?? 0) / areaMax) * 100}%`, background: a.color }} /></div></li>)}
                </ul>
              ) : <p className="mt-2 text-sm" style={muted}>Sin ingresos en {monthLabel(month)}.</p>}
            </section>

            {!empty && <div data-o="5"><IncomeInsights projects={work.projects} payments={work.payments} month={month} income={t?.income ?? 0} /></div>}
            <div data-o="6">{cierre}</div>
          </div>
        </div>
      )}

      <Sheet open={closing} title={`Cierre de ${monthLabel(month)}`} onClose={() => setClosing(false)}>
        <div className="grid gap-3">
          <dl className="grid gap-2 text-sm">
            {([['Entró', closeNow.income], ['Salió', closeNow.expense], ['Te sobró', closeNow.left], ['Apartaste para ahorro', closeNow.saved], ['Quedó por cobrar', closeNow.pending]] as const).map(([k, v]) => <div key={k} className="flex justify-between border-b pb-2" style={{ borderColor: 'var(--borde)' }}><dt>{k}</dt><dd className="font-semibold" style={{ fontVariantNumeric: 'tabular-nums' }}>{money(v)}</dd></div>)}
            <div className="flex justify-between"><dt>Clientes con mensualidad</dt><dd className="font-semibold">{closeNow.paidClients} de {closeNow.clients} pagaron</dd></div>
          </dl>
          <p className="text-sm" style={{ color: 'var(--ink-soft)' }}>{closeNote(closeNow)}</p>
          <button className="btn btn-primary" onClick={() => void confirmClose()}>{closed ? 'Volver a guardar el cierre' : 'Guardar el cierre'}</button>
        </div>
      </Sheet>

      <details className="mt-8 rounded-[var(--r-card)] p-4 text-sm" style={{ background: 'var(--surface)', boxShadow: 'inset 0 0 0 1px var(--sep)' }}>
        <summary className="cursor-pointer font-semibold">¿Cómo se mueve mi dinero?</summary>
        <ol className="mt-3 grid list-decimal gap-2 pl-5" style={{ color: 'var(--ink-soft)' }}>
          <li><strong style={{ color: 'var(--ink)' }}>Un cliente paga.</strong> Lo marcas «Cobrado» en <Link to="/app/dinero/entra" className="underline">Lo que entra</Link> y eliges a qué cuenta cayó.</li>
          <li><strong style={{ color: 'var(--ink)' }}>Sube tu cuenta.</strong> El cobro aparece solo en Movimientos como ingreso.</li>
          <li><strong style={{ color: 'var(--ink)' }}>Se aparta tu ahorro.</strong> Si activas la regla en <Link to="/app/dinero/metas" className="underline">Ahorro</Link>, un porcentaje de cada cobro va a tu meta.</li>
          <li><strong style={{ color: 'var(--ink)' }}>Ves lo que queda libre.</strong> «Libre para gastar» = lo que hay en tus cuentas menos lo que pagarás en 30 días.</li>
        </ol>
      </details>
    </div>
  )
}

