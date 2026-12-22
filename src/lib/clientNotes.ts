import { useCallback, useEffect, useState } from 'react'
import { getSettings, patchSettings } from './settings'

export type LogEntry = { id: string; date: string; text: string }
export type Domain = { id: string; label: string; kind: 'dominio' | 'hosting'; cost: number; charge: number; renewalId: string | null }
export type ClientExtra = { name?: string; phone?: string; rubro?: string; email?: string; nit?: string; aka?: string[]; log?: LogEntry[]; domains?: Domain[]; hours?: TimeLog[] }
export type ClientInfo = { name: string; rubro: string; phone: string; email: string; nit: string }
export type TimeLog = { id: string; projectId: string; start: string; min: number }
type All = Record<string, ClientExtra>

export const digits = (s: string) => s.replace(/\D/g, '')
export const waNumber = (phone: string) => { const d = digits(phone); return d.length === 8 ? `502${d}` : d }
export const cleanAll = (raw: unknown): All => {
  if (!raw || typeof raw !== 'object') return {}
  const out: All = {}
  for (const [k, v] of Object.entries(raw as Record<string, ClientExtra>)) out[k] = { ...(typeof v?.name === 'string' && v.name.trim() ? { name: v.name.slice(0, 200) } : {}), phone: typeof v?.phone === 'string' ? v.phone.slice(0, 30) : undefined, ...(typeof v?.email === 'string' ? { email: v.email.slice(0, 120) } : {}), ...(typeof v?.nit === 'string' ? { nit: v.nit.slice(0, 30) } : {}), ...(Array.isArray(v?.aka) ? { aka: v.aka.filter((a) => typeof a === 'string').slice(0, 20) } : {}), ...(typeof v?.rubro === 'string' ? { rubro: v.rubro.slice(0, 60) } : {}), log: Array.isArray(v?.log) ? v.log.filter((e) => e && typeof e.text === 'string').slice(0, 200) : [], ...(Array.isArray(v?.domains) ? { domains: v.domains.filter((d) => d && typeof d.label === 'string').slice(0, 20) } : {}), ...(Array.isArray(v?.hours) ? { hours: v.hours.filter((h) => h && typeof h.projectId === 'string' && typeof h.min === 'number').slice(-500) } : {}) }
  return out
}

const clean = (v: string, n: number) => v.trim().slice(0, n) || undefined

export function useClientExtra(key: string) {
  const [all, setAll] = useState<All>({})
  const [loaded, setLoaded] = useState(false)
  useEffect(() => { void getSettings().then((s) => { setAll(cleanAll((s as { clientExtra?: unknown }).clientExtra)); setLoaded(true) }) }, [])
  const save = useCallback((next: All) => { setAll(next); void patchSettings({ clientExtra: next } as never) }, [])
  const cur = all[key] ?? {}
  return {
    loaded,
    name: cur.name ?? '',
    phone: cur.phone ?? '',
    rubro: cur.rubro ?? '',
    email: cur.email ?? '',
    nit: cur.nit ?? '',
    aka: cur.aka ?? [],
    setInfo: (info: ClientInfo, newKey: string) => {
      const next: All = { ...all }
      const merged: ClientExtra = { ...(next[newKey] ?? {}), ...cur, name: clean(info.name, 200), rubro: clean(info.rubro, 60), phone: clean(info.phone, 30), email: clean(info.email, 120), nit: clean(info.nit, 30) }
      if (newKey !== key) { delete next[key]; merged.aka = [...new Set([...(cur.aka ?? []), key])].filter((a) => a !== newKey) }
      next[newKey] = merged
      save(next)
    },
    setRubro: (rubro: string) => save({ ...all, [key]: { ...cur, rubro: rubro.trim() || undefined } }),
    log: [...(cur.log ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
    setPhone: (phone: string) => save({ ...all, [key]: { ...cur, phone: phone.trim() || undefined } }),
    addLog: (text: string, date: string) => save({ ...all, [key]: { ...cur, log: [...(cur.log ?? []), { id: Math.random().toString(36).slice(2, 10), date, text: text.trim() }] } }),
    removeLog: (id: string) => save({ ...all, [key]: { ...cur, log: (cur.log ?? []).filter((e) => e.id !== id) } }),
    domains: cur.domains ?? [],
    setDomains: (domains: Domain[]) => save({ ...all, [key]: { ...cur, domains } }),
    hours: cur.hours ?? [],
    addHours: (h: Omit<TimeLog, 'id'>) => save({ ...all, [key]: { ...cur, hours: [...(cur.hours ?? []), { ...h, id: Math.random().toString(36).slice(2, 10) }] } }),
    removeHours: (id: string) => save({ ...all, [key]: { ...cur, hours: (cur.hours ?? []).filter((x) => x.id !== id) } }),
  }
}

export function useClientPhones(): Record<string, string> {
  const [all, setAll] = useState<All>({})
  useEffect(() => { void getSettings().then((s) => setAll(cleanAll((s as { clientExtra?: unknown }).clientExtra))) }, [])
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v.phone).map(([k, v]) => [k, v.phone as string]))
}
export function reminderText(o: { name: string; concept: string; amount: string }) {
  return `Hola ${o.name}, ¿cómo estás? Te recuerdo el pago de ${o.concept} por ${o.amount}. Cuando lo hagas, me avisas por aquí. ¡Gracias!`
}

export async function createClient(key: string, info: ClientInfo) {
  const s = await getSettings()
  const all = cleanAll((s as { clientExtra?: unknown }).clientExtra)
  const cur = all[key] ?? {}
  all[key] = { ...cur, name: clean(info.name, 200), rubro: clean(info.rubro, 60), phone: clean(info.phone, 30), email: clean(info.email, 120), nit: clean(info.nit, 30) }
  await patchSettings({ clientExtra: all } as never)
}

export function useAllClientExtra(): Record<string, ClientExtra> {
  const [all, setAll] = useState<All>({})
  useEffect(() => { void getSettings().then((s) => setAll(cleanAll((s as { clientExtra?: unknown }).clientExtra))) }, [])
  return all
}
