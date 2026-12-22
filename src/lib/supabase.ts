import { createClient } from '@supabase/supabase-js'
import { installMockApi } from '../dev/mockApi'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

if (import.meta.env.DEV && typeof localStorage !== 'undefined' && localStorage.getItem('mw_mock')) installMockApi()

export const configured = Boolean(url && key)

export const supabase = createClient(url ?? 'http://localhost', key ?? 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})
