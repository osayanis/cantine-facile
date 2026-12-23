import { ChevronLeft, ChevronRight, Printer } from 'lucide-react'
import { useState } from 'react'
import { DEADLINE_HOUR, DIETS, GRADES, HUNGERS, SCHOOL } from '../../../shared/config.ts'
import { isEditable, mainOf, toAvoid } from '../../../shared/rules.ts'
import { PlateIcon } from '../../components/Tray.tsx'
import { cap, dayLong, low, plural } from '../../format.ts'
import { useKitchen } from '../../store.tsx'

/** La feuille de service : combien, quoi, et pour qui faire attention. */
export function Service() {
  const { state } = useKitchen()
  const { now, menus, children } = state
  // La cuisine reçoit les repas des 8 derniers services et des 24 prochains.
  const past = menus.filter((m) => m.date < now.date).slice(-8), next = menus.filter((m) => m.date >= now.date).slice(0, 24)
  const days = [...past, ...next]
  const [at, setAt] = useState(Math.min(past.length, days.length - 1))
  const menu = days[at]
  const kids = new Map(children.map((c) => [c.id, c]))
  const meals = state.plan.filter((p) => p.date === menu.date)
  const n = (dish: string) => meals.filter((p) => p.dish === dish).length
  const portions = meals.reduce((s, p) => s + HUNGERS[p.hunger - 1].share, 0)
  const care = meals.map((p) => ({ p, c: kids.get(p.childId)! })).filter(({ c }) => c.allergens.length || c.diet !== 'tout')
    .map((x) => ({ ...x, avoid: toAvoid(x.c, menu, x.p.dish) }))
    .sort((a, b) => b.avoid.length - a.avoid.length || b.c.allergens.length - a.c.allergens.length || a.c.name.localeCompare(b.c.name))
  return (
    <div className="page service">
      <header className="row-head">
        <div><p className="print-only">{SCHOOL.full}, {SCHOOL.city} : feuille de service</p><h1>{cap(dayLong(menu.date))}</h1><p className="muted">{isEditable(menu.date, now) ? `Provisoire : les familles peuvent changer jusqu'à la veille, ${DEADLINE_HOUR} h` : 'Nombres définitifs, hors absents du matin'}</p></div>
        <div className="steps no-print">
          <button className="icon-btn" aria-label="Service précédent" disabled={at === 0} onClick={() => setAt(at - 1)}><ChevronLeft size={20} /></button>
          <button className="icon-btn" aria-label="Service suivant" disabled={at === days.length - 1} onClick={() => setAt(at + 1)}><ChevronRight size={20} /></button>
        </div>
      </header>
      {menu.closed ? <div className="blank"><p>Cantine fermée : {menu.closed}</p></div> : (
        <>
          <div className="count">
            <div className="count-all"><b className="num">{meals.length}</b><span>repas à servir</span></div>
            {(['plat', 'vege'] as const).map((d) => <div key={d} className={`count-dish ${d}`}><PlateIcon name={mainOf(menu, d).name} size={84} /><div><b className="num">{n(d)}</b><span>{mainOf(menu, d).name}</span></div></div>)}
          </div>
          <section>
            <h2>Quantités</h2>
            <div className="hungers">
              {HUNGERS.map((h) => { const k = meals.filter((p) => p.hunger === h.id).length; return <div key={h.id} style={{ flexGrow: Math.max(k, 1) }}><b className="num">{k}</b><small>{h.label}</small></div> })}
            </div>
            <p>Préparez l'équivalent de <b className="num">{Math.round(portions)} portions normales</b> pour {plural(meals.length, 'enfant')}.</p>
          </section>
          <div className="service-cols">
            <section>
              <h2>Allergies et régimes</h2>
              {care.length ? (
                <ul className="care">
                  {care.map(({ p, c, avoid }) => (
                    <li key={c.id} className={avoid.length ? 'bad' : ''}>
                      <span className="grow"><b>{c.name}</b>, {c.grade}<small>{[...(c.allergens.length ? [`allergie : ${c.allergens.join(', ')}`] : []), ...(c.diet !== 'tout' ? [DIETS.find((d) => d.id === c.diet)!.label.toLowerCase()] : [])].join('. ')}</small>
                        {avoid.length > 0 && <strong>Ne pas servir : {avoid.map((d) => low(d.name)).join(', ')}</strong>}</span>
                      {avoid.includes(mainOf(menu, p.dish)) ? <span className="pill other">Autre plat à prévoir</span> : <span className={`pill ${p.dish}`}>{p.dish === 'plat' ? 'Plat du jour' : 'Végé'}</span>}
                    </li>
                  ))}
                </ul>
              ) : <p className="muted">Personne à surveiller ce jour-là.</p>}
            </section>
            <section>
              <h2>Par classe</h2>
              <table>
                <thead><tr><th scope="col">Classe</th><th scope="col">Plat</th><th scope="col">Végé</th><th scope="col">Total</th></tr></thead>
                <tbody>{GRADES.map((g) => { const l = meals.filter((p) => kids.get(p.childId)!.grade === g); return <tr key={g}><td>{g}</td><td>{l.filter((p) => p.dish === 'plat').length}</td><td>{l.filter((p) => p.dish === 'vege').length}</td><td><b>{l.length}</b></td></tr> })}</tbody>
              </table>
              <button className="btn no-print" onClick={() => print()}><Printer size={18} aria-hidden />Imprimer la feuille</button>
            </section>
          </div>
        </>
      )}
    </div>
  )
}
