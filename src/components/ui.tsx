import { Hamburger, ShoppingBasket, Utensils, type LucideProps } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { MealId } from '../../shared/config.ts'
import { useStore } from '../store.tsx'

const ICONS = { self: Utensils, panier: ShoppingBasket, fastfood: Hamburger }
export function MealIcon({ meal, ...props }: { meal: MealId } & LucideProps) {
  const I = ICONS[meal]
  return <I size={18} strokeWidth={2.2} aria-hidden {...props} />
}

export function Logo() {
  return <span className="logo"><img src="/icon.svg" alt="" width="32" height="32" />CantineFacile</span>
}

export function ChildTabs() {
  const { state, childId, setChildId } = useStore()
  if (state.children.length < 2) return <p className="only-child">{state.children[0].name}<small>{state.children[0].grade}</small></p>
  return (
    <div className="tabs" role="radiogroup" aria-label="Enfant">
      {state.children.map((c) => (
        <label key={c.id} className={c.id === childId ? 'on' : ''}>
          <input type="radio" name="child" checked={c.id === childId} onChange={() => setChildId(c.id)} />
          {c.name}<small>{c.grade}</small>
        </label>
      ))}
    </div>
  )
}

/** Feuille qui monte du bas sur téléphone, fenêtre centrée sur ordinateur. */
export function Sheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="sheet" aria-label={label} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose() }}>
      {open && <div className="sheet-body">{children}</div>}
    </dialog>
  )
}

/** Exécute une action en gérant l'attente et l'erreur. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return false
    setBusy(true)
    setError('')
    try { await fn(); return true } catch (e) { setError((e as Error).message); return false } finally { setBusy(false) }
  }
  return { busy, error, run, setError }
}

export const Fault = ({ text }: { text: string }) => <p className="fault" role="alert">{text}</p>
