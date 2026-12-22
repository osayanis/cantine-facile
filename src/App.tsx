import { CalendarDays, ClipboardList, House, LogOut, Receipt, Smile, Soup, Users } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { State } from '../shared/types.ts'
import { Logo } from './components/ui.tsx'
import { link, usePath } from './router.ts'
import { Bills } from './screens/Bills.tsx'
import { Calendar } from './screens/Calendar.tsx'
import { Home } from './screens/Home.tsx'
import { Kids } from './screens/Kids.tsx'
import { Login } from './screens/Login.tsx'
import { Menus } from './screens/Menus.tsx'
import { Recap } from './screens/Recap.tsx'
import { Service } from './screens/kitchen/Service.tsx'
import { Tastes } from './screens/kitchen/Tastes.tsx'
import { ApiError, StoreProvider, api, fromCache, useStore } from './store.tsx'

interface Screen { path: string; label: string; View: () => ReactNode; Icon?: typeof House }
const SCREENS: Record<State['role'], Screen[]> = {
  famille: [
    { path: '/', label: 'Accueil', Icon: House, View: Home },
    { path: '/calendrier', label: 'Calendrier', Icon: CalendarDays, View: Calendar },
    { path: '/menus', label: 'Menus', Icon: Soup, View: Menus },
    { path: '/factures', label: 'Factures', Icon: Receipt, View: Bills },
    { path: '/enfants', label: 'Enfants', Icon: Users, View: Kids },
    { path: '/recapitulatif', label: 'Récapitulatif', View: Recap },
  ],
  cuisine: [
    { path: '/', label: 'Service', Icon: ClipboardList, View: Service },
    { path: '/menus', label: 'Menus', Icon: Soup, View: Menus },
    { path: '/avis', label: 'Avis', Icon: Smile, View: Tastes },
  ],
}

export function App() {
  const [state, setState] = useState<State | null | undefined>(undefined)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    setError('')
    try { setState(await api('/state')) } catch (e) {
      if (e instanceof ApiError && e.status === 401) setState(null)
      else setError((e as Error).message)
    }
  }, [])
  useEffect(() => void load(), [load])
  const leave = useCallback(() => setState(null), [])

  if (error) return <main className="center"><Logo /><p>{error}</p><button className="btn primary" onClick={load}>Réessayer</button></main>
  if (state === undefined) return <main className="center" aria-busy="true"><Logo /></main>
  if (state === null) return <Login onDone={load} />
  return <StoreProvider key={state.role} initial={state} onLogout={leave}><Shell /></StoreProvider>
}

function Shell() {
  const path = usePath()
  const { toast, dismiss, state, logout } = useStore()
  const [online, setOnline] = useState(navigator.onLine)
  const screens = SCREENS[state.role]
  const { label, View } = screens.find((s) => s.path === path) ?? screens[0]

  useEffect(() => { document.title = `${label} · CantineFacile` }, [label])
  useEffect(() => {
    const f = () => setOnline(navigator.onLine)
    addEventListener('online', f)
    addEventListener('offline', f)
    return () => { removeEventListener('online', f); removeEventListener('offline', f) }
  }, [])

  return (
    <div className="shell">
      <a className="skip" href="#contenu">Aller au contenu</a>
      <header className="top">
        <Logo />
        <div className="who"><span>{state.name}</span><button className="icon-btn" onClick={logout} aria-label="Se déconnecter"><LogOut size={18} /></button></div>
      </header>
      <nav className="nav" aria-label="Principale">
        <ul>
          {screens.map(({ path: p, label, Icon }) => Icon && (
            <li key={p}><a {...link(p)} aria-current={path === p ? 'page' : undefined}><Icon size={21} strokeWidth={2.2} aria-hidden /><span>{label}</span></a></li>
          ))}
        </ul>
      </nav>
      <main id="contenu" tabIndex={-1}>
        {(!online || fromCache) && <p className="offline" role="status">Hors connexion. Vous voyez les dernières données reçues.</p>}
        <View />
      </main>
      <div className="toast-zone" role="status">
        {toast && (
          <div className="toast" key={toast.id}>
            <span>{toast.text}</span>
            {toast.undo && <button onClick={() => { toast.undo!(); dismiss() }}>Annuler</button>}
          </div>
        )}
      </div>
    </div>
  )
}
