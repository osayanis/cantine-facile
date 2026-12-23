import { ArrowLeft, Printer } from 'lucide-react'
import { SCHOOL, YEAR } from '../../shared/config.ts'
import { cap, dayMonth, euro, monthYear, of, plural } from '../format.ts'
import { link } from '../router.ts'
import { useFamily } from '../store.tsx'

export function Recap() {
  const { state } = useFamily()
  const bills = [...state.bills].reverse()
  const all = bills.flatMap((b) => b.lines)
  return (
    <div className="page recap">
      <div className="steps no-print">
        <a className="btn small" {...link('/factures')}><ArrowLeft size={16} aria-hidden />Factures</a>
        <button className="btn small" onClick={() => print()}><Printer size={16} aria-hidden />Imprimer ou enregistrer en PDF</button>
      </div>
      <h1>Repas de l'année {YEAR.label}</h1>
      <p className="muted">{SCHOOL.full}, {SCHOOL.city}. Arrêté au {dayMonth(state.now.date)} {state.now.date.slice(0, 4)}. Ce récapitulatif n'est pas une attestation de l'établissement.</p>
      {state.children.map((c) => {
        const mine = bills.flatMap((b) => b.lines.filter((l) => l.childId === c.id).map((l) => ({ ...l, month: b.month })))
        return (
          <section key={c.id}>
            <h2>Repas {of(c.name)}</h2>
            <table>
              <thead><tr><th scope="col">Mois</th><th scope="col">Repas</th><th scope="col">Montant</th></tr></thead>
              <tbody>{mine.map((l) => <tr key={l.month}><td>{cap(monthYear(l.month))}</td><td>{l.meals}</td><td>{euro(l.total)}</td></tr>)}</tbody>
              <tfoot><tr><th scope="row">Total</th><td>{mine.reduce((s, l) => s + l.meals, 0)}</td><td>{euro(mine.reduce((s, l) => s + l.total, 0))}</td></tr></tfoot>
            </table>
          </section>
        )
      })}
      <p className="grand">{plural(all.reduce((s, l) => s + l.meals, 0), 'repas', 'repas')} pour la famille : <b className="num">{euro(all.reduce((s, l) => s + l.total, 0))}</b></p>
    </div>
  )
}
