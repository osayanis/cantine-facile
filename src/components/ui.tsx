import { Frown, Meh, Smile } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Score } from '../../shared/types.ts'
import { SCHOOL } from '../../shared/config.ts'
import { useFamily } from '../store.tsx'

export const SCORES: { score: Score; label: string; Icon: typeof Smile }[] = [
  { score: 3, label: 'Adoré', Icon: Smile }, { score: 2, label: 'Correct', Icon: Meh }, { score: 1, label: 'Pas aimé', Icon: Frown },
]

/** Jeton d'un enfant : une forme et une couleur à lui. */
export function Avatar({ id, size = 36 }: { id: number; size?: number }) {
  const { state } = useFamily()
  const i = state.children.findIndex((c) => c.id === id)
  return <span className={`avatar a${i % 4}`} style={{ width: size, height: size, fontSize: size * 0.46 }} aria-hidden>{state.children[i].name[0]}</span>
}

export function Logo() {
  return <span className="logo"><img src="/icon.svg" alt="" width="36" height="36" /><span>CantineFacile<small>{SCHOOL.name}, {SCHOOL.city}</small></span></span>
}

export function ChildTabs() {
  const { state, childId, setChildId } = useFamily()
  if (state.children.length < 2) return <p className="only-child">{state.children[0].name}<small>{state.children[0].grade}</small></p>
  return (
    <div className="tabs" role="radiogroup" aria-label="Enfant">
      {state.children.map((c) => (
        <label key={c.id} className={c.id === childId ? 'on' : ''}>
          <input type="radio" name="child" checked={c.id === childId} onChange={() => setChildId(c.id)} />
          <Avatar id={c.id} /><span>{c.name}<small>{c.grade}</small></span>
        </label>
      ))}
    </div>
  )
}

/** Feuille qui monte du bas sur téléphone, fenêtre centrée sur ordinateur. */
export function Sheet({ open, onClose, label, wide, children }: { open: boolean; onClose: () => void; label: string; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (open && !d.open) { d.showModal(); d.querySelector<HTMLElement>('.sheet-body')?.focus() }
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className={`sheet ${wide ? 'wide' : ''}`} aria-label={label} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose() }}>
      {open && <div className="sheet-body" tabIndex={-1}>{children}</div>}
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

/** Choix unique sous forme de pastilles. */
export function Options<T extends string | number>({ name, value, options, onChange, className = '' }: { name: string; value: T; options: { id: T; label: ReactNode; className?: string }[]; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={`opts ${className}`} role="radiogroup" aria-label={name}>
      {options.map((o) => (
        <label key={o.id} className={`opt ${o.className ?? ''} ${o.id === value ? 'on' : ''}`}>
          <input type="radio" checked={o.id === value} onChange={() => onChange(o.id)} />{o.label}
        </label>
      ))}
    </div>
  )
}
