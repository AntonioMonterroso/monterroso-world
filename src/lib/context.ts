import { useEffect } from 'react'

export type Mode = 'dev' | 'music' | 'faith' | 'body' | 'calm'

const KIND_MODE: Record<string, Mode> = {
  work: 'dev', code: 'dev', meeting: 'dev', study: 'dev',
  rehearsal: 'music', church: 'faith', exercise: 'body', rest: 'calm',
}

export const modeForKind = (kind?: string | null): Mode | null => (kind ? KIND_MODE[kind] ?? null : null)

export function modeForRoute(pathname: string): Mode | null {
  const seg = pathname.replace(/^.*\/app\/?/, '').split('/')[0]
  switch (seg) {
    case 'musica': case 'lugares': return 'music'
    case 'pulpito': return 'faith'
    case 'ejercicio': return 'body'
    case 'mente': return 'calm'
    case 'trabajo': case 'compras': case 'dinero': case 'planear': case 'envios': return 'dev'
    default: return null
  }
}

export const modeForHour = (h: number): Mode => (h >= 21 || h < 5 ? 'calm' : 'dev')

export function resolveMode(opts: { pathname: string; currentKind?: string | null; hour: number }): Mode {
  return modeForRoute(opts.pathname) ?? modeForKind(opts.currentKind) ?? modeForHour(opts.hour)
}

export function useMode(mode: Mode) {
  useEffect(() => { document.documentElement.dataset.mode = mode }, [mode])
}
