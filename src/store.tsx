import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { MealId } from '../shared/config.ts'
import { mealById } from '../shared/config.ts'
import { isEditable } from '../shared/rules.ts'
import type { Change, Child, State } from '../shared/types.ts'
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

/** Modifications pas encore validées. Clé : « enfant|date ». null = annulation. */
type Drafts = Record<string, MealId | null>
const DRAFT_KEY = 'cf-drafts'
const keyOf = (childId: number, date: string) => `${childId}|${date}`

export interface ReviewLine { date: string; meal: MealId; before: MealId | null; after: MealId | null; delta: number }
export interface ReviewChild { child: Child; lines: ReviewLine[]; delta: number; after: number }

interface Toast { id: number; text: string; undo?: () => void }

interface Store {
  state: State
  childId: number
  setChildId: (id: number) => void
  child: Child
  booked: (childId: number, date: string) => MealId | null
  draft: (childId: number, date: string) => MealId | null | undefined
  /** Ce que donnera ce jour une fois les modifications validées. */
  planned: (childId: number, date: string) => MealId | null
  setDays: (list: Change[]) => void
  clearDrafts: () => void
  review: ReviewChild[]
  count: number
  total: number
  /** Envoie une requête et met à jour l'état. Lève une erreur affichable. */
  send: (path: string, body: unknown, method?: string) => Promise<State>
  submit: () => Promise<void>
  /** Vrai juste après une validation, le temps de l'animation. */
  justSaved: boolean
  toast: Toast | null
  notify: (text: string, undo?: () => void) => void
  dismiss: () => void
  logout: () => Promise<void>
}
const Ctx = createContext<Store | null>(null)
export const useStore = () => use(Ctx)!

function loadDrafts(state: State): Drafts {
  try {
    const raw: Drafts = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}')
    const ids = new Set(state.children.map((c) => String(c.id)))
    return Object.fromEntries(Object.entries(raw).filter(([k, v]) => {
      const [id, date] = k.split('|')
      return ids.has(id) && isEditable(date, state.now) && (v === null || mealById(v))
    }))
  } catch { return {} }
}

export function StoreProvider({ initial, onLogout, children }: { initial: State; onLogout: () => void; children: ReactNode }) {
  const [state, setState] = useState(initial)
  const [childId, setChildId] = useState(initial.children[0].id)
  const [drafts, setDrafts] = useState(() => loadDrafts(initial))
  const [toast, setToast] = useState<Toast | null>(null)
  const [justSaved, setJustSaved] = useState(false)

  useEffect(() => {
    if (!justSaved) return
    const t = setTimeout(() => setJustSaved(false), 1300)
    return () => clearTimeout(t)
  }, [justSaved])

  useEffect(() => localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts)), [drafts])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), toast.undo ? 8000 : 4000)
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

  const index = useMemo(() => new Map(state.bookings.map((b) => [keyOf(b.childId, b.date), b])), [state.bookings])
  const booked = useCallback((id: number, date: string) => index.get(keyOf(id, date))?.meal ?? null, [index])
  const draft = useCallback((id: number, date: string) => drafts[keyOf(id, date)], [drafts])
  const planned = useCallback((id: number, date: string) => {
    const d = drafts[keyOf(id, date)]
    return d === undefined ? booked(id, date) : d
  }, [drafts, booked])

  const setDays = useCallback((list: Change[]) => setDrafts((prev) => {
    const next = { ...prev }
    for (const { childId, date, meal } of list) {
      if (meal === (index.get(keyOf(childId, date))?.meal ?? null)) delete next[keyOf(childId, date)]
      else next[keyOf(childId, date)] = meal
    }
    return next
  }), [index])

  const review = useMemo(() => state.children.flatMap((child): ReviewChild[] => {
    const lines = Object.entries(drafts).filter(([k]) => k.startsWith(child.id + '|')).map(([k, after]): ReviewLine => {
      const date = k.split('|')[1]
      const b = index.get(k)
      return { date, before: b?.meal ?? null, after, meal: (after ?? b?.meal)!, delta: (after ? mealById(after)!.price : 0) - (b?.price ?? 0) }
    }).filter((l) => l.before !== l.after).sort((a, b) => a.date.localeCompare(b.date))
    if (!lines.length) return []
    const delta = lines.reduce((s, l) => s + l.delta, 0)
    return [{ child, lines, delta, after: child.wallet - child.reserved - delta }]
  }), [state.children, drafts, index])

  const notify = useCallback((text: string, undo?: () => void) => setToast({ id: Date.now(), text, undo }), [])
  const send = useCallback(async (path: string, body: unknown, method?: string) => {
    try {
      const next = await api(path, body, method)
      setState(next)
      return next
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onLogout()
      throw e
    }
  }, [onLogout])

  const submit = useCallback(async () => {
    const changes: Change[] = review.flatMap((r) => r.lines.map((l) => ({ childId: r.child.id, date: l.date, meal: l.after })))
    const inverse: Change[] = review.flatMap((r) => r.lines.map((l) => ({ childId: r.child.id, date: l.date, meal: l.before })))
    await send('/bookings', { changes })
    setDrafts({})
    setJustSaved(true)
    navigator.vibrate?.([12, 40, 18])
    notify(changes.length === 1 ? 'Votre modification est enregistrée.' : `Vos ${changes.length} modifications sont enregistrées.`, () => {
      send('/bookings', { changes: inverse }).then(() => notify('Tout est revenu comme avant.')).catch((e) => notify(e.message))
    })
  }, [review, send, notify])

  const logout = useCallback(async () => {
    await api('/logout', {}).catch(() => {})
    localStorage.removeItem(DRAFT_KEY)
    if ('caches' in window) await caches.delete('cf-data')
    go('/')
    onLogout()
  }, [onLogout])

  const value: Store = {
    state, childId, setChildId, child: state.children.find((c) => c.id === childId)!, booked, draft, planned, setDays,
    clearDrafts: () => setDrafts({}), review, count: review.reduce((s, r) => s + r.lines.length, 0), total: review.reduce((s, r) => s + r.delta, 0),
    send, submit, justSaved, toast, notify, dismiss: () => setToast(null), logout,
  }
  return <Ctx value={value}>{children}</Ctx>
}
