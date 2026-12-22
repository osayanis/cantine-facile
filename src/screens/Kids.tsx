import { CalendarPlus, LogOut } from 'lucide-react'
import { useState } from 'react'
import { ALLERGENS, DIETS, HUNGERS, SERVED_WEEKDAYS } from '../../shared/config.ts'
import { ChildTabs, Options } from '../components/ui.tsx'
import { cap, of } from '../format.ts'
import { useFamily } from '../store.tsx'

const NAMES: Record<number, string> = { 1: 'Lundi', 2: 'Mardi', 4: 'Jeudi', 5: 'Vendredi' }

export function Kids() {
  const { state, child, send, notify, logout } = useFamily()
  const save = (patch: object, text: string) => void send(`/children/${child.id}`, patch, 'PATCH').then(() => notify(text)).catch((e) => notify(e.message))
  const flip = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
  return (
    <div className="page settings">
      <h1>Enfants</h1>
      <ChildTabs />
      <section>
        <h2>{child.name} mange le</h2>
        <div className="opts">
          {SERVED_WEEKDAYS.map((d) => (
            <label key={d} className={`opt ${child.days.includes(d) ? 'on plat' : ''}`}><input type="checkbox" checked={child.days.includes(d)} onChange={() => save({ days: flip(child.days, d) }, `Habitudes ${of(child.name)} enregistrées.`)} />{NAMES[d]}</label>
          ))}
        </div>
        <p className="muted">Valable jusqu'à la fin de l'année. Les exceptions du calendrier sont gardées.</p>
      </section>
      <section>
        <h2>Son appétit</h2>
        <Options name="Appétit" value={child.hunger} options={HUNGERS.map((h) => ({ id: h.id, label: h.label }))} onChange={(hunger) => save({ hunger }, `${child.name} : ${HUNGERS[hunger - 1].label.toLowerCase()}.`)} />
        <p className="muted">La cuisine prépare la bonne quantité et jette moins.</p>
      </section>
      <section>
        <h2>Son régime</h2>
        <Options name="Régime" value={child.diet} options={DIETS} onChange={(diet) => save({ diet }, `Régime ${of(child.name)} enregistré.`)} />
      </section>
      <section>
        <h2>Ses allergies</h2>
        <div className="opts">
          {ALLERGENS.map((a) => (
            <label key={a} className={`opt ${child.allergens.includes(a) ? 'alert' : ''}`}><input type="checkbox" checked={child.allergens.includes(a)} onChange={() => save({ allergens: flip(child.allergens, a) }, `Allergies ${of(child.name)} enregistrées.`)} />{cap(a)}</label>
          ))}
        </div>
        <p className="muted">Si le plat du jour en contient, l'autre plat est choisi d'office. La cuisine voit l'alerte, mais un protocole d'accueil reste nécessaire.</p>
      </section>
      <section>
        <h2>Cet appareil</h2>
        <Theme />
        <div className="actions">
          <a className="btn" href="/api/repas.ics" download><CalendarPlus size={18} aria-hidden />Ajouter les repas à mon agenda</a>
          <button className="btn" onClick={logout}><LogOut size={18} aria-hidden />Se déconnecter</button>
        </div>
      </section>
    </div>
  )
}

function Theme() {
  const [theme, setTheme] = useState(() => localStorage.getItem('cf-theme') ?? 'auto')
  return <Options name="Apparence" value={theme} options={[{ id: 'auto', label: 'Automatique' }, { id: 'light', label: 'Clair' }, { id: 'dark', label: 'Sombre' }]} onChange={(t) => {
    setTheme(t)
    if (t === 'auto') { localStorage.removeItem('cf-theme'); delete document.documentElement.dataset.theme } else { localStorage.setItem('cf-theme', t); document.documentElement.dataset.theme = t }
  }} />
}
