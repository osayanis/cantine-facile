import { useEffect, useRef, useState } from 'react'
import { euro } from '../format.ts'

/** Montant qui défile jusqu'à sa nouvelle valeur : on voit l'argent bouger. */
export function Money({ cents, className = '' }: { cents: number; className?: string }) {
  const [shown, setShown] = useState(cents)
  const from = useRef(cents)
  useEffect(() => {
    const start = from.current
    if (start === cents) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { from.current = cents; setShown(cents); return }
    const t0 = performance.now()
    let id = requestAnimationFrame(function step(t) {
      const p = Math.min(1, Math.max(0, (t - t0) / 380))
      from.current = p === 1 ? cents : Math.round(start + (cents - start) * (1 - (1 - p) ** 3))
      setShown(from.current)
      if (p < 1) id = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(id)
  }, [cents])
  return <span className={`num ${className}`}><span aria-hidden>{euro(shown)}</span><span className="sr">{euro(cents)}</span></span>
}
