import { useSyncExternalStore, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
addEventListener('popstate', emit)

export function go(path: string) {
  if (path === location.pathname) return scrollTo({ top: 0, behavior: 'smooth' })
  const run = () => {
    history.pushState(null, '', path)
    flushSync(emit)
    scrollTo(0, 0)
  }
  // Fondu natif entre deux écrans quand le navigateur sait le faire.
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(run)
  else run()
}
export const usePath = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => location.pathname)
export const link = (path: string) => ({
  href: path,
  onClick: (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    go(path)
  },
})
