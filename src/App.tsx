import { CalendarDays, House, LogOut, Settings as Cog, Soup, Wallet as WalletIcon } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { State } from '../shared/types.ts'
import { Review } from './components/Review.tsx'
import { Logo, Sheet } from './components/ui.tsx'
import { Money } from './components/Money.tsx'
import { plural } from './format.ts'
import { link, usePath } from './router.ts'
import { Book } from './screens/Book.tsx'
import { Home } from './screens/Home.tsx'
import { Login } from './screens/Login.tsx'
import { Menus } from './screens/Menus.tsx'
import { Recap } from './screens/Recap.tsx'
import { Settings } from './screens/Settings.tsx'
import { Wallet } from './screens/Wallet.tsx'
import { ApiError, StoreProvider, api, fromCache, useStore } from './store.tsx'

const NAV = [
  { path: '/', label: 'Accueil', Icon: House },
  { path: '/reserver', label: 'Réserver', Icon: CalendarDays },
  { path: '/menus', label: 'Menus', Icon: Soup },
  { path: '/porte-monnaie', label: 'Porte-monnaie', short: 'Solde', Icon: WalletIcon },
  { path: '/reglages', label: 'Réglages', Icon: Cog },
]
const SCREENS: Record<string, { title: string; View: () => React.ReactNode }> = {
  '/': { title: 'Accueil', View: Home },
  '/reserver': { title: 'Réserver', View: Book },
  '/menus': { title: 'Menus', View: Menus },
  '/porte-monnaie': { title: 'Porte-monnaie', View: Wallet },
  '/reglages': { title: 'Réglages', View: Settings },
  '/recapitulatif': { title: 'Récapitulatif', View: Recap },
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
  return <StoreProvider initial={state} onLogout={leave}><Shell /></StoreProvider>
}

function Shell() {
  const path = usePath()
  const { count, total, toast, dismiss, state, logout } = useStore()
  const [open, setOpen] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const { title, View } = SCREENS[path] ?? SCREENS['/']

  useEffect(() => { document.title = `${title} · CantineFacile` }, [title])
  useEffect(() => {
    const f = () => setOnline(navigator.onLine)
    addEventListener('online', f)
    addEventListener('offline', f)
    return () => { removeEventListener('online', f); removeEventListener('offline', f) }
  }, [])

  return (
    <div className={`shell ${count ? 'has-draft' : ''} ${path === '/reserver' ? 'booking' : ''}`}>
      <a className="skip" href="#contenu">Aller au contenu</a>
      <header className="top">
        <Logo />
        <div className="who"><span>{state.parent}</span><button className="icon-btn" onClick={logout} aria-label="Se déconnecter"><LogOut size={18} /></button></div>
      </header>
      <nav className="nav" aria-label="Principale">
        <ul>
          {NAV.map(({ path: p, label, short, Icon }) => (
            <li key={p}><a {...link(p)} aria-current={path === p ? 'page' : undefined}><Icon size={21} strokeWidth={2.2} aria-hidden />{short ? <><span className="narrow-only" aria-hidden>{short}</span><span className="wide-only">{label}</span></> : <span>{label}</span>}</a></li>
          ))}
        </ul>
      </nav>
      <main id="contenu" tabIndex={-1}>
        {(!online || fromCache) && <p className="offline" role="status">Hors connexion. Vous voyez les dernières données reçues.</p>}
        <View />
      </main>
      {count > 0 && (
        <button className="draft-bar" onClick={() => setOpen(true)}>
          <span><b>{plural(count, 'modification')} à valider</b><small><Money cents={Math.abs(total)} />{total < 0 ? ' libérés' : ''}</small></span>
          <span className="draft-go">Vérifier</span>
        </button>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} label="Vérifier vos modifications"><Review onDone={() => setOpen(false)} /></Sheet>
      <div className="toast-zone" role="status">
        {toast && (
          <div className="toast" key={toast.id}>
            <span>{toast.text}</span>
            {toast.undo && <button onClick={() => { toast.undo!(); dismiss() }}>Revenir en arrière</button>}
          </div>
        )}
      </div>
    </div>
  )
}
