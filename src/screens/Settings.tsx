import { CalendarPlus, LogOut } from 'lucide-react'
import { useState } from 'react'
import { ALLERGENS, MEALS, type Allergen, type MealId } from '../../shared/config.ts'
import type { WeekPattern } from '../../shared/rules.ts'
import { ChildTabs, Fault, MealIcon, useAction } from '../components/ui.tsx'
import { cap, euro, of } from '../format.ts'
import { useStore } from '../store.tsx'

const DAYS = [['1', 'Lundi'], ['2', 'Mardi'], ['4', 'Jeudi'], ['5', 'Vendredi']] as const
const THEMES = [['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']] as const
const ALERTS = [0, 1000, 1500, 2500, 4000]

export function Settings() {
  const { child, send, notify, logout } = useStore()
  const { busy, error, run } = useAction()
  const [theme, setTheme] = useState(localStorage.getItem('cf-theme') ?? 'auto')
  const save = (patch: object) => run(async () => { await send(`/children/${child.id}`, patch, 'PATCH'); notify('Réglage enregistré.') })
  const setDay = (d: keyof WeekPattern, meal: MealId | null) => {
    const pattern = { ...child.pattern }
    if (meal) pattern[d] = meal
    else delete pattern[d]
    save({ pattern })
  }
  const toggle = (a: Allergen) => save({ allergens: child.allergens.includes(a) ? child.allergens.filter((x) => x !== a) : [...child.allergens, a] })

  return (
    <div className="page settings">
      <h1>Réglages</h1>
      <ChildTabs />
      {error && <Fault text={error} />}
      <section aria-busy={busy}>
        <h2>Semaine type {of(child.name)}</h2>
        <p className="muted">Ses repas habituels. Vous pourrez remplir un mois entier d'un seul geste.</p>
        <div className="pattern">
          {DAYS.map(([d, label]) => (
            <fieldset key={d}>
              <legend>{label}</legend>
              <div className="opts four">
                {MEALS.map((m) => (
                  <label key={m.id} className={`opt ${m.id} ${child.pattern[d] === m.id ? 'on' : ''}`}>
                    <input type="radio" name={`p${d}`} checked={child.pattern[d] === m.id} onChange={() => setDay(d, m.id)} />
                    <MealIcon meal={m.id} size={17} />{m.short}
                  </label>
                ))}
                <label className={`opt ${child.pattern[d] ? '' : 'on'}`}><input type="radio" name={`p${d}`} checked={!child.pattern[d]} onChange={() => setDay(d, null)} />Aucun</label>
              </div>
            </fieldset>
          ))}
        </div>
      </section>
      <section>
        <h2>Allergènes à signaler</h2>
        <p className="muted">Les plats concernés seront marqués dans les menus. Cela ne prévient pas la cuisine.</p>
        <div className="opts">
          {ALLERGENS.map((a) => (
            <label key={a} className={`opt ${child.allergens.includes(a) ? 'on alert' : ''}`}><input type="checkbox" checked={child.allergens.includes(a)} onChange={() => toggle(a)} />{cap(a)}</label>
          ))}
        </div>
      </section>
      <section>
        <h2>Alerte de solde</h2>
        <label className="field narrow">Signaler quand il reste moins de
          <select value={child.alertAt} onChange={(e) => save({ alertAt: Number(e.target.value) })}>
            {ALERTS.map((a) => <option key={a} value={a}>{a ? euro(a) : 'Ne pas signaler'}</option>)}
          </select>
        </label>
      </section>
      <section>
        <h2>Cet appareil</h2>
        <div className="opts" role="radiogroup" aria-label="Apparence">
          {THEMES.map(([id, label]) => (
            <label key={id} className={`opt ${theme === id ? 'on' : ''}`}>
              <input type="radio" name="theme" checked={theme === id} onChange={() => {
                setTheme(id)
                localStorage.setItem('cf-theme', id)
                if (id === 'auto') delete document.documentElement.dataset.theme
                else document.documentElement.dataset.theme = id
              }} />{label}
            </label>
          ))}
        </div>
        <div className="actions">
          <a className="btn" href="/api/repas.ics" download><CalendarPlus size={18} aria-hidden />Ajouter les repas à mon agenda</a>
          <button className="btn" onClick={logout}><LogOut size={18} aria-hidden />Se déconnecter</button>
        </div>
      </section>
    </div>
  )
}
