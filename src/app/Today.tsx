import { Check, ChevronDown, Eye, EyeOff, Feather, HeartHandshake, Moon, Plus, Repeat2, Sparkles, Trash2, Wind } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Chk } from '../components/ui'
import Sheet from '../components/Sheet'
import DayRitual from '../components/DayRitual'
import OverwhelmSheet from '../components/OverwhelmSheet'
import { ResumeHint } from '../components/Resume'
import Cobrado from '../components/Cobrado'
import { dueRules, type Rule } from '../lib/ifthen'
import { daysUntil, stateOf, type Renewal } from '../lib/renewals'
import { lentToChase, promiseState, sortPromises, type Promise_, type Stuff } from '../lib/loose'
import { useCheckins } from '../lib/checkin'
import { isSoftDay } from '../lib/rhythm'
import { exitKindFor, type ExitList } from '../lib/exitlist'
import type { SuggestInput } from '../lib/suggest'
import { ahora, readSnoozed, snooze, snoozeCount, tomorrowMorning, type Item } from '../lib/ahora'
import { freeGaps, peakHour, planDay } from '../lib/dayplan'
import { duePlans, type Plan } from '../lib/savings'
import type { Goal } from '../lib/finance'
import { currentMonth, money, useProjects } from '../lib/projects'
import { monthlyClients, type ClientRow } from '../lib/incoming'
import { rankRecipes, type PantryItem, type Recipe } from '../lib/kitchen'
import { useFreeToSpend } from '../lib/useFree'
import { useMinHabits } from '../lib/minHabits'
import { step, useHabitExtras } from '../lib/habitExtra'
import { supabase } from '../lib/supabase'
import { useAttention } from '../lib/attention'
import { blockApplies, kindMeta, useBlocks, useInbox, usePriorities } from '../lib/data'
import { weekDone, type Habit, type HabitLog } from '../lib/habits'
import { currentKind, isScheduled, progressOf, type Routine, type Run, type Step } from '../lib/routines'
import { useTable } from '../lib/table'
import { eventKinds, reminderMeta, useEvents } from '../lib/events'
import { fmtMin, localISO, nowMin } from '../lib/time'

const greet = (h: number) => (h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches')
const softKey = (d: string) => `mw_soft_${d}`
const readSoft = (d: string) => { try { return localStorage.getItem(softKey(d)) === '1' } catch { return false } }

export default function Today() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t) }, [])
  const m = nowMin(now)

  const { blocks } = useBlocks()
  const todays = useMemo(() => blocks.filter((b) => blockApplies(b, localISO(now))), [blocks, now])
  const current = todays.find((b) => m >= b.start_min && m < b.end_min)
  const next = todays.find((b) => b.start_min > m)

  const evs = useEvents()
  const todayISO = localISO(now)
  const agenda = useMemo(() => evs.between(todayISO, todayISO), [evs, todayISO])

  const habits = useTable<Habit>('habits', { col: 'position', asc: true })
  const hlogs = useTable<HabitLog>('habit_logs', { col: 'day', asc: false })
  const activeHabits = habits.rows.filter((h) => !h.archived)
  const hx = useHabitExtras(todayISO)
  const toggleHabit = async (h: Habit) => {
    const ex = hlogs.rows.find((l) => l.habit_id === h.id && l.day === todayISO)
    const per = hx.all[h.id]?.perDay ?? 1
    if (per > 1) {
      const r = ex ? { count: 0, done: false } : step(hx.all[h.id], todayISO, 1)
      hx.setCount(h.id, todayISO, r.count)
      if (r.done && !ex) await hlogs.add({ habit_id: h.id, day: todayISO })
      else if (!r.done && ex) await hlogs.remove(ex.id)
      return
    }
    if (ex) await hlogs.remove(ex.id); else await hlogs.add({ habit_id: h.id, day: todayISO })
  }

  const routinesDb = useTable<Routine>('routines', { col: 'position', asc: true })
  const routineSteps = useTable<Step>('routine_steps', { col: 'position', asc: true })
  const routineRuns = useTable<Run>('routine_runs', { col: 'day', asc: false })
  const kindNow = currentKind(now.getHours())
  const routineNow = kindNow ? routinesDb.rows.find((x) => x.kind === kindNow && isScheduled(x, now.getDay())) : undefined
  const routineStepsNow = routineNow ? routineSteps.rows.filter((x) => x.routine_id === routineNow.id) : []
  const routineRunNow = routineNow ? routineRuns.rows.find((x) => x.routine_id === routineNow.id && x.day === todayISO) : undefined
  const routineProgress = progressOf(routineRunNow, routineStepsNow)

  const pr = usePriorities()
  const inbox = useInbox()
  const [draft, setDraft] = useState('')

  const rulesDb = useTable<Rule>('if_then', { col: 'created_at', asc: true })
  const renewalsDb = useTable<Renewal>('renewals', { col: 'next_due', asc: true })
  const stuffDb = useTable<Stuff>('stuff', { col: 'created_at', asc: false })
  const promisesDb = useTable<Promise_>('promises', { col: 'created_at', asc: false })
  const openPromises = useMemo(() => sortPromises(promisesDb.rows.filter((p) => !p.done), todayISO), [promisesDb.rows, todayISO])
  const chase = useMemo(() => lentToChase(stuffDb.rows, todayISO), [stuffDb.rows, todayISO])
  const exitLists = useTable<ExitList>('exit_lists', { col: 'position', asc: true })
  const dueNow = useMemo(() => dueRules(rulesDb.rows, { nowMin: m, hour: now.getHours(), today: todayISO, blocks: blocks.filter((b) => blockApplies(b, todayISO)).map((b) => ({ kind: b.kind, title: b.title, start_min: b.start_min, end_min: b.end_min })) }), [rulesDb.rows, m, now, todayISO, blocks])

  const departure = useMemo(() => {
    const cands: { kind: string | null; start: number }[] = [
      ...agenda.filter((o) => !o.state.done && o.event.start_min > m - 5).map((o) => ({ kind: exitKindFor(o.event.kind), start: o.event.start_min })),
      ...(next ? [{ kind: exitKindFor(next.kind), start: next.start_min }] : []),
    ].filter((c) => c.kind).sort((a, b) => a.start - b.start)
    const c = cands[0]
    const list = c ? exitLists.rows.find((l) => l.kind === c.kind) : undefined
    return c && list ? { id: list.id, name: list.name, mins: c.start - m } : null
  }, [agenda, next, m, exitLists.rows])

  const attention = useAttention(now)
  const checkins = useCheckins()
  const soft = isSoftDay(checkins.today)
  const [overwhelm, setOverwhelm] = useState(false)
  const [dump, setDump] = useState(false)
  const suggestInput = useMemo((): SuggestInput => ({
    nowMin: m,
    current: current ? { title: current.title, endMin: current.end_min } : null,
    next: next ? { title: next.title, startMin: next.start_min } : null,
    priorities: { open: pr.tasks.filter((t) => !t.done).length, total: pr.tasks.length },
    overdue: attention.overdue.filter((o) => !promisesDb.rows.some((p) => p.event_id === o.id) && !stuffDb.rows.some((i) => i.event_id === o.id) && !renewalsDb.rows.some((r) => r.event_id === o.id)),
    followUps: attention.followUps.map((d) => ({ id: d.id, title: d.title, recipient: d.recipient })),
    toSend: attention.toSend.map((d) => ({ id: d.id, title: d.title, recipient: d.recipient })),
    habitsPending: activeHabits.filter((h) => !hlogs.rows.some((l) => l.habit_id === h.id && l.day === todayISO)).map((h) => ({ id: h.id, name: h.name })),
    routine: routineNow && routineStepsNow.length > 0 && !routineRunNow?.completed ? { id: routineNow.id, name: routineNow.name, started: routineProgress.done > 0 } : null,
    inbox: inbox.items.length,
    lowEnergy: soft,
    exitList: departure,
    promises: openPromises.filter((p) => ['overdue', 'today'].includes(promiseState(p, todayISO))).map((p) => ({ id: p.id, text: p.text, person: p.person, overdue: promiseState(p, todayISO) === 'overdue' })),
    chase: chase.map((c) => ({ id: c.id, name: c.name, person: c.person })),
    renewals: renewalsDb.rows.filter((r) => stateOf(r, todayISO) !== 'later').map((r) => ({ id: r.id, name: r.name, days: daysUntil(r, todayISO) })),
  }), [renewalsDb.rows, promisesDb.rows, stuffDb.rows, openPromises, chase, departure, soft, m, current, next, pr.tasks, attention, activeHabits, hlogs.rows, todayISO, routineNow, routineStepsNow.length, routineRunNow, routineProgress.done, inbox.items.length])
  const savingsPlans = useTable<Plan>('savings_plans', { col: 'planned_for', asc: true })
  const savingsGoals = useTable<Goal>('savings_goals', { col: 'created_at', asc: true })
  const dueSavings = useMemo(() => duePlans(savingsPlans.rows, todayISO), [savingsPlans.rows, todayISO])
  const focusRows = useTable<{ id: string; actual_min: number; started_at: string }>('focus_sessions', { col: 'started_at', asc: false })
  const dayPlan = useMemo(() => {
    const open = pr.tasks.filter((t) => !t.done).map((t) => t.title)
    if (open.length === 0) return []
    const busy = [
      ...todays.map((b) => ({ start: b.start_min, end: b.end_min })),
      ...agenda.filter((o) => !o.state.done).map((o) => ({ start: o.event.start_min, end: (o.event as { end_min?: number | null }).end_min ?? o.event.start_min + 30 })),
    ]
    return planDay({ priorities: open, gaps: freeGaps(busy, Math.max(m, 7 * 60)), energy: checkins.today?.energy ?? null, peak: peakHour(focusRows.rows) })
  }, [pr.tasks, todays, agenda, m, checkins.today?.energy, focusRows.rows])
  const error = pr.error || inbox.error || evs.error || habits.error || routinesDb.error


  const nav = useNavigate()
  const work = useProjects()
  const recipes = useTable<Recipe>('recipes', { col: 'title', asc: true })
  const pantry = useTable<PantryItem>('pantry_items', { col: 'name', asc: true })
  const free = useFreeToSpend()
  const setlists = useTable<{ id: string; title: string; event_date: string | null; song_ids: string[] }>('setlists', { col: 'created_at', asc: false })
  const quotesDb = useTable<{ id: string; client_name: string; title: string; status: string; created_at: string; updated_at?: string }>('quotes', { col: 'created_at', asc: false })
  const quotesToFollow = useMemo(() => quotesDb.rows.filter((q) => q.status === 'sent').map((q) => ({ id: q.id, client: q.client_name || q.title, days: Math.floor((now.getTime() - new Date(q.updated_at ?? q.created_at).getTime()) / 86_400_000) })).filter((q) => q.days >= 3), [quotesDb.rows, now])
  const setlistToday = setlists.rows.find((x) => x.event_date === localISO(now))
  const minHabits = useMinHabits()
  const [manualSoft, setManualSoft] = useState(() => readSoft(localISO()))
  const [snoozed, setSnoozed] = useState(() => readSnoozed())
  const [moreOpen, setMoreOpen] = useState(false)
  const [cobro, setCobro] = useState<ClientRow | null>(null)
  const [cobroMsg, setCobroMsg] = useState('')
  const softOn = soft || manualSoft
  const toggleSoft = () => { const v = !manualSoft; setManualSoft(v); try { localStorage.setItem(softKey(todayISO), v ? '1' : '0') } catch { } }

  const collect = useMemo(() => monthlyClients(work.projects, work.payments, currentMonth(now), now)
    .filter((r) => r.state !== 'paid' && (r.state === 'late' || r.lateMonths.length > 0 || r.project.billing_day === now.getDate()))
    .map((r) => ({ id: r.project.id, title: r.project.title, late: r.state === 'late' || r.lateMonths.length > 0 })), [work.projects, work.payments, now])
  const cookReady = useMemo(() => rankRecipes(recipes.rows, pantry.rows).filter((x) => x.miss.length === 0).length, [recipes.rows, pantry.rows])
  const savingsRows = useMemo(() => dueSavings.map((p) => ({ id: p.id, amount: money(p.amount), goal: savingsGoals.rows.find((g) => g.id === p.goal_id)?.title ?? 'tu ahorro' })), [dueSavings, savingsGoals.rows])

  const items = useMemo(() => ahora(suggestInput, { collect, savings: savingsRows, cookReady, quotes: quotesToFollow }, { soft: softOn, snoozed }), [suggestInput, collect, savingsRows, cookReady, quotesToFollow, softOn, snoozed])
  const top = items[0]
  const topSnoozes = top ? snoozeCount(top.id, now.getTime()) : 0
  const rest = items.slice(1)

  const firstStart = todays.length ? Math.min(...todays.map((b) => b.start_min)) : 8 * 60
  const lastEnd = todays.length ? Math.max(...todays.map((b) => b.end_min)) : 19 * 60
  const mode: 'arranque' | 'dia' | 'cierre' = now.getHours() >= 4 && m < firstStart ? 'arranque' : m >= lastEnd ? 'cierre' : 'dia'

  const doneP = pr.tasks.filter((t) => t.done).length
  const doneH = activeHabits.filter((h) => hlogs.rows.some((l) => l.habit_id === h.id && l.day === todayISO)).length
  const shownTasks = softOn ? pr.tasks.filter((t) => !t.done).slice(0, 1).concat(pr.tasks.filter((t) => t.done)) : pr.tasks
  const shownHabits = softOn ? (minHabits.ids.length ? activeHabits.filter((h) => minHabits.ids.includes(h.id)) : activeHabits.slice(0, 2)) : activeHabits

  const runInline = async (it: Item) => {
    if (it.inline === 'event-done' && it.ref) await evs.setState(it.ref, todayISO, { done: true })
    else if (it.inline === 'promise-done' && it.ref) await promisesDb.update(it.ref, { done: true, done_on: todayISO } as never)
    else if (it.inline === 'cobrado' && it.ref) setCobro(monthlyClients(work.projects, work.payments, currentMonth(now), now).find((r) => r.project.id === it.ref) ?? null)
    else if (it.inline === 'anotar') window.dispatchEvent(new CustomEvent('mw-anotar'))
    else if (it.inline === 'pick') { document.getElementById('mis3')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => document.getElementById('prio-in')?.focus(), 350) }
  }
  const later = (it: Item) => setSnoozed(snooze(it.id))
  const tomorrow = (it: Item) => setSnoozed(snooze(it.id, Date.now(), tomorrowMorning()))
  const carryOver = async () => {
    const t = new Date(now); t.setDate(t.getDate() + 1)
    await supabase.from('tasks').update({ priority_date: localISO(t) }).eq('priority_date', todayISO).eq('done', false)
    void pr.reload()
  }

  const Action = ({ it, big = false }: { it: Item; big?: boolean }) => it.inline
    ? <button className={`btn btn-primary ${big ? '' : '!min-h-10 !px-4'}`} onClick={() => void runInline(it)}>{it.act}</button>
    : <Link to={it.to} className={`btn btn-primary ${big ? '' : '!min-h-10 !px-4'}`}>{it.act}</Link>

  const [undo, setUndo] = useState<{ label: string; restore: () => void } | null>(null)
  useEffect(() => { if (!undo) return; const t = setTimeout(() => setUndo(null), 6000); return () => clearTimeout(t) }, [undo])
  const addPriority = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.trim() || pr.tasks.length >= 3) return
    pr.add(draft.trim()); setDraft('')
  }
  const [agDay, setAgDay] = useState<0 | 1>(0)
  const [showFree, setShowFree] = useState(false)
  const tmwISO = useMemo(() => { const t = new Date(now); t.setDate(t.getDate() + 1); return localISO(t) }, [now])
  const agISO = agDay === 0 ? todayISO : tmwISO
  const agRows = useMemo(() => {
    const evRows = (agDay === 0 ? agenda : evs.between(tmwISO, tmwISO)).map((o) => {
      const end = (o.event as { end_min?: number | null }).end_min ?? null
      const c = o.event.type === 'reminder' ? reminderMeta.color : eventKinds[o.event.kind].color
      const kind = o.event.type === 'reminder' ? reminderMeta.label : eventKinds[o.event.kind].label
      return { key: `e-${o.event.id}`, start: o.event.start_min, end, title: o.event.title, sub: [kind, o.event.location, end ? `${end - o.event.start_min} min` : null].filter(Boolean).join(' · '), color: c, done: o.state.done, evId: o.event.id as string | null, date: o.date }
    })
    const blRows = blocks.filter((b) => blockApplies(b, agISO)).map((b) => ({ key: `b-${b.id}`, start: b.start_min, end: b.end_min as number | null, title: b.title, sub: `${kindMeta[b.kind].label} · ${fmtMin(b.start_min)} a ${fmtMin(b.end_min)}`, color: kindMeta[b.kind].color, done: false, evId: null as string | null, date: agISO }))
    return [...blRows, ...evRows].sort((a, b) => a.start - b.start)
  }, [agDay, agenda, evs, tmwISO, blocks, agISO])
  const isPast = (r: { start: number; end: number | null; done: boolean }) => r.done || (agDay === 0 && (r.end ?? r.start + 30) <= m)
  const agDone = agRows.filter(isPast).length
  const nextRow = agDay === 0 ? agRows.find((r) => r.start > m && !r.done) : undefined
  const inTxt = (mins: number) => mins < 60 ? `en ${mins} min` : `en ${Math.round(mins / 60)} h`
  const gap = useMemo(() => {
    const busy = agRows.filter((r) => !r.key.startsWith('b-')).map((r) => ({ start: r.start, end: r.end ?? r.start + 30 }))
    return freeGaps(busy, agDay === 0 ? Math.max(m, 8 * 60) : 8 * 60, 21 * 60, 60)[0]
  }, [agRows, agDay, m])

  const week7 = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - 6 + i); return localISO(d) }), [now])
  const monthRows = useMemo(() => monthlyClients(work.projects, work.payments, currentMonth(now), now), [work.projects, work.payments, now])
  const paidN = monthRows.filter((r) => r.state === 'paid').length
  const lateN = monthRows.filter((r) => r.state === 'late' || r.lateMonths.length > 0).length
  const dueTodayN = monthRows.filter((r) => r.state !== 'paid' && r.project.billing_day === now.getDate()).length
  const nextToCollect = monthRows.find((r) => r.state === 'late' || r.lateMonths.length > 0) ?? monthRows.find((r) => r.state !== 'paid')
  const monthName = now.toLocaleDateString('es', { month: 'long' })
  const workouts = useTable<{ id: string; performed_on: string }>('workout_logs', { col: 'performed_on', asc: false })
  const weekStart = useMemo(() => { const d = new Date(now); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return localISO(d) }, [now])
  const sessions = new Set(workouts.rows.filter((w) => w.performed_on >= weekStart && w.performed_on <= todayISO).map((w) => w.performed_on)).size
  const GOAL = 4
  const ringC = 2 * Math.PI * 34
  const freePct = free.available > 0 ? Math.max(0, Math.min(1, free.free / free.available)) : 0
  const status = pr.tasks.length ? `${doneP} de ${pr.tasks.length} hechas` : 'Aún no eliges tus 3'

  return (
    <div className="hoy grid gap-4">
      <header className="grid gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-4xl">{greet(now.getHours())}</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--tinta-suave)' }}>{status}{activeHabits.length ? ` · ${doneH} de ${activeHabits.length} hábitos` : ''}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="chip-btn" aria-pressed={softOn} onClick={toggleSoft} title="Mostrar menos cosas hoy"><Feather size={16} aria-hidden /> Día suave</button>
          <button type="button" className="chip-btn" onClick={() => setOverwhelm(true)} title="Ver una sola cosa"><HeartHandshake size={16} aria-hidden /> Me abruma</button>
        </div>
      </header>

      {error && <p role="alert" className="rounded-xl px-3 py-2 text-sm" style={{ background: 'var(--aviso-suave)', color: 'var(--aviso-texto)' }}>{error}</p>}

      <div className="hoy-w">
      <div className="hoy-w-col">
      <section aria-labelledby="ag-t" className="w-card" data-o="1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="w-eyebrow">{(agDay === 0 ? now : new Date(tmwISO + 'T12:00:00')).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <h2 id="ag-t" className="mt-1 font-display text-2xl leading-tight">{agRows.length === 0 ? 'Día libre' : `${agRows.length} ${agRows.length === 1 ? 'cosa' : 'cosas'}${agDay === 0 ? ` · ${agDone} ${agDone === 1 ? 'hecha' : 'hechas'}` : ''}`}</h2>
          </div>
          <div className="w-seg" role="tablist" aria-label="Día de la agenda">
            <button type="button" role="tab" aria-selected={agDay === 0} onClick={() => setAgDay(0)} title="Ver la agenda de hoy">Hoy</button>
            <button type="button" role="tab" aria-selected={agDay === 1} onClick={() => setAgDay(1)} title="Ver la agenda de mañana">Mañana</button>
          </div>
        </div>
        {agDay === 0 && setlistToday && <Link to="/app/musica/setlists" className="w-setlist mt-3" title="Abrir el setlist de hoy"><span className="font-semibold">Setlist: {setlistToday.title}</span><span className="text-sm" style={{ color: 'var(--tinta-suave)' }}>{setlistToday.song_ids.length} canciones · Tocar</span></Link>}
        {agRows.length > 0 ? (
          <ul key={agDay} className="w-ag mt-3">
            {agRows.map((r) => (
              <li key={r.key} className={`w-ag-fila${isPast(r) ? ' pasada' : ''}`}>
                <span className="w-ag-hora">{fmtMin(r.start)}</span>
                <span className="w-ag-barra" style={{ background: r.color }} aria-hidden />
                <span className="min-w-0 flex-1"><span className={`block truncate font-semibold ${r.done ? 'line-through' : ''}`}>{r.title}</span><span className="block truncate text-sm" style={{ color: 'var(--tinta-suave)' }}>{r.sub}</span></span>
                {nextRow?.key === r.key && <span className="w-chip">{inTxt(r.start - m)}</span>}
                {r.evId && agDay === 0 && !r.done && nextRow?.key !== r.key && <button type="button" className="w-mini" onClick={() => void evs.setState(r.evId!, r.date, { done: true })} title={`Marcar hecho: ${r.title}`}>Hecho</button>}
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm" style={{ color: 'var(--tinta-suave)' }}>Nada en la agenda. Usa ＋ para anotar algo.</p>}
        <div className="mt-3 flex items-center justify-between gap-2 text-sm" style={{ color: 'var(--tinta-suave)' }}>
          <span>{gap ? `Libre de ${fmtMin(gap.start)} a ${fmtMin(gap.end)}` : ''}</span>
          <Link to={agDay === 0 ? '/app/planear/dia' : '/app/planear/dia?d=1'} className="font-semibold underline" title="Abrir la agenda completa">Ver agenda</Link>
        </div>
      </section>

      {mode !== 'dia' ? (
        <section aria-label={mode === 'arranque' ? 'Arranque del día' : 'Cierre del día'} className="grid gap-3" data-o={mode === 'arranque' ? '2' : '5'}>
          <DayRitual ck={checkins} hour={mode === 'arranque' ? 8 : 20} prioritiesDone={doneP} habitsDone={doneH} onAddPriority={(t) => pr.add(t)} />
          {routineNow && routineStepsNow.length > 0 && !routineRunNow?.completed && (
            <Link to={`/app/mente/rutinas/${routineNow.id}/hacer`} className="btn btn-primary w-fit">{mode === 'arranque' ? <Sparkles size={16} aria-hidden /> : <Moon size={16} aria-hidden />} Empezar {routineNow.name}</Link>
          )}
          {mode === 'cierre' && pr.tasks.some((t) => !t.done) && <button className="btn btn-ghost w-fit" onClick={() => void carryOver()}>Pasar lo pendiente a mañana</button>}
        </section>
      ) : (
        <section aria-labelledby="ahora-t" className="w-ahora" data-o="5">
          <p id="ahora-t" className="w-eyebrow" style={{ color: 'var(--marca)' }}>Ahora te conviene</p>
          {top ? (
            <>
              <h2 className="mt-1 font-display text-2xl leading-tight">{top.title}</h2>
              <p className="mt-1 text-sm" style={{ color: 'var(--tinta-suave)' }}>{top.reason}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2"><Action it={top} big /><button className="btn btn-ghost" onClick={() => later(top)}>Más tarde</button><button className="btn btn-ghost" onClick={() => tomorrow(top)}>Mañana</button></div>
              {topSnoozes >= 3 && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl px-3 py-2 text-sm" style={{ background: 'var(--aviso-suave)', color: 'var(--aviso-texto)' }}>
                  <Repeat2 size={16} aria-hidden /><span className="min-w-0 flex-1">Lo has pospuesto {topSnoozes} veces estas dos semanas. Quizá esta no es su hora.</span>
                  {top.to && !top.inline && <Link to={top.to} className="font-semibold underline">Cambiarle la hora</Link>}
                </div>
              )}
              {rest.length > 0 && (
                <div className="mt-3 border-t pt-2" style={{ borderColor: 'var(--borde)' }}>
                  <button type="button" className="flex min-h-11 w-full items-center justify-between text-sm font-semibold" aria-expanded={moreOpen} onClick={() => setMoreOpen((v) => !v)}>{rest.length} más <ChevronDown size={16} aria-hidden style={{ transform: moreOpen ? 'rotate(180deg)' : undefined, transition: 'transform .2s' }} /></button>
                  {moreOpen && <ul className="mt-1 grid gap-2">{rest.map((it) => <li key={it.id} className="flex items-center gap-3 rounded-2xl p-3" style={{ background: 'var(--superficie-2)' }}><div className="min-w-0 flex-1"><p className="t font-semibold">{it.title}</p><p className="text-xs" style={{ color: 'var(--tinta-suave)' }}>{it.reason}</p></div><Action it={it} /></li>)}</ul>}
                </div>
              )}
            </>
          ) : (
            <>
              <h2 className="mt-1 font-display text-2xl leading-tight">{pr.tasks.find((t) => !t.done)?.title ?? 'Nada urgente'}</h2>
              <div className="mt-3"><Link to="/app/mente/enfoque" className="btn btn-primary">Enfocarme</Link></div>
            </>
          )}
        </section>
      )}
      <div data-o="6"><ResumeHint /></div>
      </div>

      <div className="hoy-w-col">
      <section id="mis3" aria-labelledby="mis3-t" className="w-card" data-o="3">
        <div className="flex items-center justify-between"><h2 id="mis3-t" className="font-display text-xl">{softOn ? 'Tu cosa de hoy' : 'Tus 3 de hoy'}</h2><span className="text-sm font-semibold" style={{ color: 'var(--marca)' }}>{doneP} de {pr.tasks.length || (softOn ? 1 : 3)}</span></div>
        <ul className="mt-1">
          {shownTasks.map((t) => {
            const plan = dayPlan.find((p) => p.title === t.title)
            return (
              <li key={t.id} className="w-tarea">
                <button type="button" className="flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left" onClick={() => pr.toggle(t.id)} aria-pressed={t.done} aria-label={`${t.title}: ${t.done ? 'hecha' : 'pendiente'}`} title={t.done ? 'Marcar como pendiente' : 'Marcar como hecha'}>
                  <span className={`w-check${t.done ? ' on' : ''}`} aria-hidden>{t.done && <Check size={15} strokeWidth={3} />}</span>
                  <span className={`min-w-0 truncate font-semibold ${t.done ? 'line-through opacity-60' : ''}`}>{t.title}</span>
                </button>
                {plan && !t.done && <span className="shrink-0 text-sm" style={{ color: 'var(--tinta-suave)' }}>{plan.min} min</span>}
                <button className="grid size-10 shrink-0 place-items-center rounded-full" aria-label={`Borrar prioridad: ${t.title}`} title="Borrar" onClick={() => { pr.remove(t.id); setUndo({ label: 'Prioridad borrada', restore: () => pr.add(t.title) }) }}><Trash2 size={15} aria-hidden /></button>
              </li>
            )
          })}
          {pr.tasks.length < (softOn ? 1 : 3) && (
            <li className="w-tarea">
              <form onSubmit={addPriority} className="flex w-full items-center gap-3">
                <label className="sr-only" htmlFor="prio-in">Nueva prioridad</label>
                <span className="w-check w-check-mas" aria-hidden><Plus size={14} /></span>
                <input id="prio-in" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} placeholder={pr.tasks.length ? 'Otra prioridad' : '¿Qué es lo más importante hoy?'} className="row-input" />
                {draft.trim() && <button className="btn btn-sec !min-h-10">Agregar</button>}
              </form>
            </li>
          )}
          {!softOn && dueNow.map(({ rule, why }) => (
            <li key={rule.id} className="w-tarea"><button type="button" className="flex min-h-12 w-full items-center gap-3 text-left" onClick={() => void rulesDb.update(rule.id, { last_done: todayISO })} title="Marcar como hecho hoy"><Chk on={false} tone="var(--marca)" /><span className="min-w-0"><span className="block">{rule.action}</span><span className="block text-xs" style={{ color: 'var(--tinta-suave)' }}>{why}</span></span></button></li>
          ))}
        </ul>
      </section>

      {!softOn && (
      <div className="w-grid" data-o="4">
        {free.hasAccounts && (
          <section className="w-card w-chica" aria-labelledby="libre-t">
            <div className="flex items-start justify-between gap-2"><h2 id="libre-t" className="w-titulo">Libre para gastar</h2>
              <button type="button" className="w-ojo" onClick={() => setShowFree((v) => !v)} aria-pressed={showFree} aria-label={showFree ? 'Ocultar cantidad' : 'Ver cantidad'} title={showFree ? 'Ocultar cantidad' : 'Ver cantidad'}>{showFree ? <Eye size={16} aria-hidden /> : <EyeOff size={16} aria-hidden />}</button></div>
            <p className="mt-3 font-display text-2xl" style={{ color: free.free < 0 ? 'var(--aviso-texto)' : undefined }}>{free.loading ? '…' : showFree ? money(free.free) : 'Q ••••'}</p>
            <div className="w-barra mt-3" aria-hidden><span style={{ width: `${freePct * 100}%` }} /></div>
            <Link to="/app/dinero" className="mt-2 block text-sm" style={{ color: 'var(--tinta-suave)' }} title="Abrir Dinero">{showFree ? 'Ver en Dinero' : 'Toca el ojo para verlo'}</Link>
          </section>
        )}
        <Link to="/app/ejercicio" className="w-card w-chica" title="Abrir Ejercicio">
          <h2 className="w-titulo">Ejercicio</h2>
          <div className="mt-2 flex items-center gap-3">
            <svg viewBox="0 0 80 80" width="64" height="64" aria-hidden className="shrink-0"><circle cx="40" cy="40" r="34" fill="none" strokeWidth="10" style={{ stroke: 'var(--track)' }} /><circle className="anillo" cx="40" cy="40" r="34" fill="none" strokeWidth="10" strokeLinecap="round" transform="rotate(-90 40 40)" strokeDasharray={ringC} strokeDashoffset={ringC * (1 - Math.min(1, sessions / GOAL))} style={{ stroke: 'var(--sec-1)', opacity: sessions ? 1 : 0 }} /></svg>
            <p className="min-w-0"><span className="block font-display text-2xl leading-none">{sessions} de {GOAL}</span><span className="text-sm" style={{ color: 'var(--tinta-suave)' }}>esta semana</span></p>
          </div>
        </Link>
        {monthRows.length > 0 && (
          <section className="w-card w-chica" aria-labelledby="cob-t">
            <h2 id="cob-t" className="w-titulo first-letter:uppercase">Cobros de {monthName}</h2>
            <p className="mt-2 font-display text-2xl leading-none">{paidN} de {monthRows.length}</p>
            <p className="mt-1 text-sm" style={{ color: 'var(--tinta-suave)' }}>{[dueTodayN ? `${dueTodayN} hoy` : null, lateN ? `${lateN} ${lateN === 1 ? 'atrasado' : 'atrasados'}` : null].filter(Boolean).join(' · ') || (paidN === monthRows.length ? 'Todo cobrado' : 'Al día')}</p>
            <div className="w-cuadros mt-2" aria-hidden>{monthRows.map((r) => <i key={r.project.id} className={r.state === 'paid' ? 'on' : r.state === 'late' || r.lateMonths.length > 0 ? 'tarde' : ''} />)}</div>
            {nextToCollect && <button type="button" className="btn btn-primary !min-h-10 mt-3 w-full" onClick={() => setCobro(nextToCollect)} title={`Registrar el cobro de ${nextToCollect.project.title}`}>Ya cobré</button>}
          </section>
        )}
        {shownHabits.length > 0 && (
          <section className="w-card w-chica" aria-labelledby="hab-t">
            <div className="flex items-center justify-between gap-2"><h2 id="hab-t" className="w-titulo">Hábitos</h2><Link to="/app/mente" className="text-sm font-semibold" style={{ color: 'var(--marca)' }} title="Ver todos los hábitos">Ver</Link></div>
            <div className="mt-1 grid gap-1.5">
              {shownHabits.slice(0, 4).map((h) => {
                const done = hlogs.rows.some((l) => l.habit_id === h.id && l.day === todayISO)
                return (
                  <button key={h.id} type="button" className="w-habito" aria-pressed={done} onClick={() => void toggleHabit(h)} title={`${done ? `Desmarcar ${h.name} de hoy` : `Marcar ${h.name} hoy`} · ${weekDone(h.id, hlogs.rows, todayISO)}/${h.target_per_week} esta semana`}>
                    <span className="block truncate text-sm font-semibold">{h.name}</span>
                    <span className="w-cuadros w-cuadros-hab" aria-hidden>{week7.map((d) => <i key={d} className={`${hlogs.rows.some((l) => l.habit_id === h.id && l.day === d) ? 'on' : ''}${d === todayISO ? ' hoy' : ''}`} />)}</span>
                  </button>
                )
              })}
            </div>
          </section>
        )}
      </div>
      )}
      </div>
      </div>
      {cobroMsg && <p role="status" className="rounded-xl px-4 py-3 text-sm" style={{ background: 'var(--personal-suave)', color: 'var(--personal-texto)' }}>{cobroMsg}</p>}
      <Cobrado row={cobro} addPayment={work.addPayment} onClose={() => setCobro(null)} onDone={setCobroMsg} />

      {undo && (
        <div role="status" className="fixed left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full py-1 pr-2 pl-5 text-sm" style={{ bottom: 'calc(6.5rem + env(safe-area-inset-bottom))', background: 'var(--tinta)', color: 'var(--fondo)' }}>
          {undo.label}
          <button className="min-h-11 rounded-full px-3 font-semibold underline" onClick={() => { undo.restore(); setUndo(null) }}>Deshacer</button>
        </div>
      )}

      <Sheet open={overwhelm} title="Me abruma" onClose={() => setOverwhelm(false)}>
        <div className="grid gap-4">
          <p className="text-sm" style={{ color: 'var(--ink-soft)' }}>Lo demás puede esperar. Por ahora, una sola cosa:</p>
          <div className="rounded-3xl p-4" style={{ background: 'var(--marca-suave)' }}>
            <p className="font-display text-2xl leading-tight">{top?.title ?? pr.tasks.find((t) => !t.done)?.title ?? 'Respirar un momento'}</p>
            {top && <p className="mt-1 text-sm" style={{ color: 'var(--ink-soft)' }}>{top.reason}</p>}
          </div>
          <div className="grid gap-2">
            {top && (top.inline ? <button className="btn btn-primary" onClick={() => { setOverwhelm(false); void runInline(top) }}>Hacer esto</button> : <button className="btn btn-primary" onClick={() => { setOverwhelm(false); nav(top.to) }}>Hacer esto</button>)}
            <button className="btn btn-sec" onClick={() => { setOverwhelm(false); nav('/app/mente/enfoque?min=15&auto=1' + (top ? `&tarea=${encodeURIComponent(top.title)}` : '')) }}>Enfocarme 15 min</button>
            <button className="btn btn-sec" onClick={() => { setOverwhelm(false); nav('/app/mente/ocio') }}>Tomar un descanso</button>
            <button className="min-h-11 text-sm underline" style={{ color: 'var(--ink-soft)' }} onClick={() => { setOverwhelm(false); setDump(true) }}><Wind size={14} aria-hidden className="mr-1 inline" />Prefiero soltar todo lo que tengo en la cabeza</button>
          </div>
        </div>
      </Sheet>
      <OverwhelmSheet open={dump} onClose={() => setDump(false)} priorities={pr.tasks.filter((t) => !t.done).map((t) => t.title)} dump={async (lines) => { for (const l of lines) await inbox.add(l) }} />
    </div>
  )
}
