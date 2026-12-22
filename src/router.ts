import { useSyncExternalStore, type MouseEvent } from 'react'

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
addEventListener('popstate', emit)

export function go(path: string) {
  if (path !== location.pathname) history.pushState(null, '', path)
  scrollTo(0, 0)
  emit()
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
