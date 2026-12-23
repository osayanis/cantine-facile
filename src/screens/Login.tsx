import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { Tray } from '../components/Tray.tsx'
import { Fault, Logo, useAction } from '../components/ui.tsx'
import { go } from '../router.ts'
import { api } from '../store.tsx'
import type { Menu } from '../../shared/types.ts'
import type { ReactNode } from 'react'

export function Login({ onDone }: { onDone: () => void }) {
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const { busy, error, run } = useAction()
  const enter = (l: string, p: string) => run(async () => { await api('/login', { login: l, password: p }); go('/'); onDone() })

  return (
    <Frame>
      <Logo />
      <h1>La cantine, sans y penser.</h1>
      <p className="muted lead">Vos enfants mangent selon leurs habitudes. Vous ne dites que ce qui change.</p>
      <form onSubmit={(e) => { e.preventDefault(); enter(login, password) }}>
        <label className="field">Identifiant<input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} required /></label>
        <label className="field">Mot de passe
          <span className="with-btn">
            <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
            <button type="button" className="icon-btn" aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onClick={() => setShow(!show)}>{show ? <EyeOff size={19} /> : <Eye size={19} />}</button>
          </span>
        </label>
        {error && <Fault text={error} />}
        <button className="btn primary" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</button>
      </form>
      <div className="demo">
        <p>Version de démonstration : élèves, menus et prix sont inventés. Entrez sans mot de passe :</p>
        <div className="demo-doors">
          <button className="btn" disabled={busy} onClick={() => enter('demo', 'cantine')}>Côté famille</button>
          <button className="btn" disabled={busy} onClick={() => enter('cuisine', 'cantine')}>Côté cuisine</button>
        </div>
      </div>
    </Frame>
  )
}

const sample = (date: string, ...names: string[]): Menu => ({
  date, closed: null, note: null, alt: { course: 'Plat', name: names[1], allergens: [], tags: [] },
  dishes: (['Entrée', 'Plat', 'Accompagnement', 'Laitage', 'Dessert'] as const).map((course, i) => ({ course, name: names[i], allergens: [], tags: [] })),
})
const TRAYS = [
  sample('a', 'Betteraves', 'Quiche aux poireaux', 'Salade verte', 'Comté', 'Clémentine'),
  sample('b', 'Carottes râpées', 'Pizza aux légumes grillés', 'Salade verte', 'Yaourt nature', 'Kiwi'),
  sample('c', 'Concombre', 'Poulet rôti', 'Purée', 'Camembert', 'Salade de fruits'),
]
const Frame = ({ children }: { children: ReactNode }) => (
  <div className="gate">
    <div className="gate-art" aria-hidden><Tray menu={TRAYS[0]} tone="vert" /><Tray menu={TRAYS[1]} tone="bleu" /><Tray menu={TRAYS[2]} tone="rouge" /></div>
    <main className="login">{children}</main>
  </div>
)
