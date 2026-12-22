import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Child, Choice, FamilyState, KitchenState, Plan, State } from '../shared/types.ts'
import { go } from './router.ts'

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) { super(message); this.status = status }
}

/** Vrai si les dernières données viennent du cache du téléphone. */
export let fromCache = false

export async function api<T = State>(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
  let res: Response
  try {
    res = await fetch('/api' + path, { method, headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new ApiError('Pas de connexion. Vérifiez votre réseau puis réessayez.', 0)
  }
  if (path === '/state') fromCache = res.headers.has('X-Hors-Ligne')
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(data?.error ?? 'Le serveur ne répond pas. Réessayez dans un instant.', res.status)
  return data
}

interface Toast { id: number; text: string; undo?: () => void }
interface Store<S extends State> {
  state: S
  /** Envoie une requête et met à jour l'état. Lève une erreur affichable. */
  send: (path: string, body: unknown, method?: string) => Promise<State>
  /** Change ce qui est prévu, tout de suite à l'écran, avec retour en arrière. */
  change: (list: Choice[], text: string) => Promise<void>
  toast: Toast | null
  notify: (text: string, undo?: () => void) => void
  dismiss: () => void
  logout: () => Promise<void>
  childId: number
  setChildId: (id: number) => void
}
const Ctx = createContext<Store<State> | null>(null)
export const useStore = () => use(Ctx)!
export const useKitchen = () => useStore() as Store<KitchenState>

export function useFamily() {
  const store = useStore() as Store<FamilyState>
  const { plan: all, children } = store.state
  const index = useMemo(() => new Map(all.map((p) => [`${p.childId}|${p.date}`, p])), [all])
  const plan = useCallback((childId: number, date: string): Plan | undefined => index.get(`${childId}|${date}`), [index])
  return { ...store, plan, child: children.find((c) => c.id === store.childId) as Child }
}

export function StoreProvider({ initial, onLogout, children }: { initial: State; onLogout: () => void; children: ReactNode }) {
  const [state, setState] = useState(initial)
  const [childId, setChildId] = useState(initial.children[0].id)
  const [toast, setToast] = useState<Toast | null>(null)
  const latest = useRef(state)
  latest.current = state
  const seq = useRef(0)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), toast.undo ? 7000 : 4000)
    return () => clearTimeout(t)
  }, [toast])

  // Une app laissée ouverte sur le téléphone se remet à jour quand on y revient.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') api('/state').then(setState).catch((e) => { if (e.status === 401) onLogout() })
    }
    document.addEventListener('visibilitychange', refresh)
    addEventListener('online', refresh)
    return () => { document.removeEventListener('visibilitychange', refresh); removeEventListener('online', refresh) }
  }, [onLogout])

  const notify = useCallback((text: string, undo?: () => void) => setToast({ id: Date.now() + Math.random(), text, undo }), [])
  const send = useCallback(async (path: string, body: unknown, method?: string) => {
    const n = ++seq.current
    try {
      const next = await api(path, body, method)
      // Si une autre demande est partie entre-temps, c'est sa réponse qui compte.
      if (n === seq.current) setState(next)
      return next
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onLogout()
      throw e
    }
  }, [onLogout])

  const change = useCallback(async (list: Choice[], text: string) => {
    if (!list.length) return
    const at = new Map(latest.current.plan.map((p) => [`${p.childId}|${p.date}`, p]))
    const inverse = list.map((c): Choice => {
      const p = at.get(`${c.childId}|${c.date}`)!
      return { childId: c.childId, date: c.date, ...(c.eats !== undefined && { eats: p.eats }), ...(c.dish && { dish: p.dish }), ...(c.hunger && { hunger: p.hunger }) }
    })
    const wanted = new Map(list.map((c) => [`${c.childId}|${c.date}`, c]))
    setState((s) => ({ ...s, plan: s.plan.map((p) => ({ ...p, ...wanted.get(`${p.childId}|${p.date}`) })) }) as State)
    navigator.vibrate?.(8)
    try {
      await send('/choices', { choices: list })
      notify(text, () => {
        send('/choices', { choices: inverse }).then(() => notify("C'est annulé.")).catch((e) => notify(e.message))
      })
    } catch (e) {
      notify((e as Error).message)
      // L'écran montrait déjà le changement : on le remet comme avant.
      const undone = new Map(inverse.map((c) => [`${c.childId}|${c.date}`, c]))
      setState((s) => ({ ...s, plan: s.plan.map((p) => ({ ...p, ...undone.get(`${p.childId}|${p.date}`) })) }) as State)
    }
  }, [send, notify])

  const logout = useCallback(async () => {
    await api('/logout', {}).catch(() => {})
    if ('caches' in window) await caches.delete('cf-data-2')
    go('/')
    onLogout()
  }, [onLogout])

  return <Ctx value={{ state, send, change, toast, notify, dismiss: () => setToast(null), logout, childId, setChildId }}>{children}</Ctx>
}
