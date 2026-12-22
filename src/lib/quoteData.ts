import { useCallback, useEffect, useMemo } from 'react'
import { DEFAULT_PAGE, SEED_EXTRAS, SEED_PACKAGES, type Extra, type PageData, type Pkg, type Quote } from './quotes'
import { supabase } from './supabase'
import { useTable } from './table'

type PageRow = { id: string; data: Partial<PageData> }

let seeding: Promise<void> | null = null
async function seedOnce() {
  await supabase.from('quote_page').insert({ data: {} })
  await supabase.from('quote_packages').insert(SEED_PACKAGES)
  await supabase.from('quote_extras').insert(SEED_EXTRAS)
}

export function useCatalog() {
  const pkgs = useTable<Pkg>('quote_packages', { col: 'position', asc: true })
  const extras = useTable<Extra>('quote_extras', { col: 'position', asc: true })
  const pageT = useTable<PageRow>('quote_page', { col: 'created_at', asc: true })
  const loading = pkgs.loading || extras.loading || pageT.loading

  useEffect(() => {
    if (loading || pageT.rows.length > 0 || pkgs.rows.length > 0) return
    seeding ??= seedOnce().finally(() => { seeding = null })
    void seeding.then(() => { void pkgs.reload?.(); void extras.reload?.(); void pageT.reload?.() })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, pageT.rows.length, pkgs.rows.length])

  const page: PageData = useMemo(() => ({ ...DEFAULT_PAGE, ...(pageT.rows[0]?.data ?? {}) }), [pageT.rows])
  const savePage = useCallback(async (patch: Partial<PageData>) => {
    const merged = { ...page, ...patch } as Record<string, unknown>
    const next = Object.fromEntries(Object.entries(merged).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify((DEFAULT_PAGE as Record<string, unknown>)[k])))
    const row = pageT.rows[0]
    if (row) await pageT.update(row.id, { data: next }); else await pageT.add({ data: next })
  }, [page, pageT])
  return { pkgs, extras, page, savePage, loading, error: pkgs.error || extras.error || pageT.error }
}

export type Pricing = { page: Partial<PageData>; packages: Pkg[]; extras: Extra[] }
export async function fetchPricing(): Promise<Pricing | null> {
  const { data, error } = await supabase.rpc('public_pricing')
  if (error || !data) return null
  return data as Pricing
}
export type SharedQuote = Omit<Quote, 'shared' | 'share_token' | 'project_id' | 'number'> & { page: Partial<PageData> }
export async function fetchQuote(token: string): Promise<SharedQuote | null> {
  const { data, error } = await supabase.rpc('quote_by_token', { t: token })
  if (error || !data) return null
  return data as SharedQuote
}
