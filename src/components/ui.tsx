import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { MealId } from '../../shared/config.ts'
import { useStore } from '../store.tsx'

/** Petits dessins de repas, dans le même style que le plateau. */
const GLYPHS: Record<MealId, ReactNode> = {
  self: <><rect x="1" y="6.500" width="30" height="21.500" rx="5.500" fill="#161513" opacity=".18" /><rect x="1" y="5" width="30" height="21.500" rx="5.500" fill="#2c62d8" /><circle cx="11.700" cy="15.800" r="7.900" fill="#fff" /><path d="M10.900 10.600a5.200 5.200 0 0 0 0 10.400Z" fill="#f0762e" /><path d="M12.700 10.700a5.200 5.200 0 0 1 0 10.200Z" fill="#4fa64a" /><circle cx="24.800" cy="10.800" r="3.500" fill="#fff" /><circle cx="24.800" cy="10.800" r="2" fill="#ffd43b" /><circle cx="24.800" cy="20.300" r="3.900" fill="#fff" /><circle cx="24.800" cy="20.300" r="2.400" fill="#da3b36" /></>,
  panier: <><path d="M3.500 25.500 27.500 6.200a1.800 1.800 0 0 1 2.900 1.400v17.900Z" fill="#c98b45" stroke="#c98b45" strokeWidth="3" strokeLinejoin="round" /><path d="M9.500 23.500 27.300 9.200v14.300Z" fill="#fbe9c6" /><path d="M3.500 26.300q2.250 2.600 4.500 0t4.500 0 4.500 0 4.500 0 4.500 0 4.500 0" fill="none" stroke="#4fa64a" strokeWidth="3" strokeLinecap="round" /></>,
  fastfood: <><path d="M4 14.500C4 7.500 9 4 16 4s12 3.500 12 10.500Z" fill="#e39a43" /><path d="M11 8.800h.1M16 7.600h.1M21 9.200h.1" stroke="#fdeecb" strokeWidth="2.200" strokeLinecap="round" /><path d="M3.500 17.300q2.100 2.700 4.200 0t4.200 0 4.200 0 4.200 0 4.200 0 4 0" fill="none" stroke="#4fa64a" strokeWidth="3.200" strokeLinecap="round" /><rect x="4" y="19.500" width="24" height="4.200" rx="2.100" fill="#6e3423" /><path d="M4 25h24a5 5 0 0 1-5 4.500H9A5 5 0 0 1 4 25Z" fill="#d38a37" /></>,
}
export const MealIcon = ({ meal, size = 24 }: { meal: MealId; size?: number }) => <svg className="glyph" width={size} height={size} viewBox="0 0 32 32" aria-hidden>{GLYPHS[meal]}</svg>

/** Jeton d'un enfant : une forme et une couleur à lui. */
export function Avatar({ id, size = 36 }: { id: number; size?: number }) {
  const { state } = useStore()
  const i = state.children.findIndex((c) => c.id === id)
  return <span className={`avatar a${i % 4}`} style={{ width: size, height: size, fontSize: size * 0.46 }} aria-hidden>{state.children[i].name[0]}</span>
}

export function Logo() {
  return <span className="logo"><img src="/icon.svg" alt="" width="36" height="36" />CantineFacile</span>
}

export function ChildTabs() {
  const { state, childId, setChildId } = useStore()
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
