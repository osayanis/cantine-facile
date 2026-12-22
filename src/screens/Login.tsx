import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { Tray } from '../components/Tray.tsx'
import { Fault, Logo, useAction } from '../components/ui.tsx'
import { cap, monthName, of } from '../format.ts'
import { api } from '../store.tsx'
import type { Menu } from '../../shared/types.ts'
import type { ReactNode } from 'react'

type Step = { step: 'done' } | { step: 'question'; ticket: string; child: string }
const MONTHS = Array.from({ length: 12 }, (_, i) => cap(monthName(`2026-${String(i + 1).padStart(2, '0')}-01`)))

export function Login({ onDone }: { onDone: () => void }) {
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [remember, setRemember] = useState(true)
  const [ask, setAsk] = useState<{ ticket: string; child: string } | null>(null)
  const { busy, error, run, setError } = useAction()

  if (ask) return (
    <Frame>
      <Logo />
      <h1>Quel est le mois de naissance {of(ask.child)} ?</h1>
      <p className="muted">Une seule vérification pour confirmer que c'est bien vous.</p>
      <div className="months">
        {MONTHS.map((m, i) => (
          <button key={m} className="btn" disabled={busy} onClick={() => run(async () => {
            await api('/login/answer', { ticket: ask.ticket, month: i + 1, remember })
            onDone()
          })}>{m}</button>
        ))}
      </div>
      {error && <Fault text={error} />}
      <label className="check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />Ne plus me le demander sur cet appareil</label>
      <button className="btn quiet" onClick={() => { setAsk(null); setError('') }}>Changer de compte</button>
      <p className="demo">Compte de démonstration : Noé est né en mai.</p>
    </Frame>
  )

  return (
    <Frame>
      <Logo />
      <h1>Les repas de la semaine, réservés en quelques secondes.</h1>
      <form onSubmit={(e) => {
        e.preventDefault()
        run(async () => {
          const r = await api<Step>('/login', { login, password })
          if (r.step === 'done') onDone()
          else setAsk(r)
        })
      }}>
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
        <p>Version de démonstration : n'entrez pas vos vrais identifiants EcoleDirecte.</p>
        <button className="btn" onClick={() => { setLogin('demo'); setPassword('cantine') }}>Remplir avec le compte de démonstration</button>
      </div>
    </Frame>
  )
}

const SAMPLE: Menu = { date: '', dishes: [
  { course: 'Entrée', name: 'Carottes râpées', allergens: [] }, { course: 'Plat', name: 'Pizza aux légumes grillés', allergens: [] },
  { course: 'Accompagnement', name: 'Salade verte', allergens: [] }, { course: 'Laitage', name: 'Yaourt nature', allergens: [] }, { course: 'Dessert', name: 'Kiwi', allergens: [] },
] }
const Frame = ({ children }: { children: ReactNode }) => (
  <div className="gate">
    <div className="gate-art" aria-hidden><Tray meal="panier" date="a" /><Tray menu={SAMPLE} date="b" /><Tray meal="fastfood" date="c" /></div>
    <main className="login">{children}</main>
  </div>
)
