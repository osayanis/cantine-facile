import { ArrowLeft, Printer } from 'lucide-react'
import { YEAR } from '../../shared/config.ts'
import { cap, dayMonth, euro, monthYear, of, plural } from '../format.ts'
import { link } from '../router.ts'
import { useStore } from '../store.tsx'

export function Recap() {
  const { state } = useStore()
  const meals = state.transactions.filter((t) => t.kind === 'meal')
  const total = -meals.reduce((s, t) => s + t.amount, 0)
  return (
    <div className="page recap">
      <div className="steps no-print">
        <a className="btn small" {...link('/porte-monnaie')}><ArrowLeft size={16} aria-hidden />Porte-monnaie</a>
        <button className="btn small" onClick={() => print()}><Printer size={16} aria-hidden />Imprimer ou enregistrer en PDF</button>
      </div>
      <h1>Repas consommés, année {YEAR.label}</h1>
      <p className="muted">Arrêté au {dayMonth(state.now.date)} {state.now.date.slice(0, 4)}. Ce récapitulatif n'est pas une attestation de l'établissement.</p>
      {state.children.map((c) => {
        const mine = meals.filter((t) => t.childId === c.id)
        const months = [...new Set(mine.map((t) => t.date.slice(0, 7)))].sort()
        return (
          <section key={c.id}>
            <h2>Repas {of(c.name)}</h2>
            <table>
              <thead><tr><th scope="col">Mois</th><th scope="col">Repas</th><th scope="col">Montant</th></tr></thead>
              <tbody>{months.map((m) => { const l = mine.filter((t) => t.date.startsWith(m)); return <tr key={m}><td>{cap(monthYear(m))}</td><td>{l.length}</td><td>{euro(-l.reduce((s, t) => s + t.amount, 0))}</td></tr> })}</tbody>
              <tfoot><tr><th scope="row">Total</th><td>{mine.length}</td><td>{euro(-mine.reduce((s, t) => s + t.amount, 0))}</td></tr></tfoot>
            </table>
          </section>
        )
      })}
      <p className="grand">{plural(meals.length, 'repas', 'repas')} pour la famille : <b className="num">{euro(total)}</b></p>
    </div>
  )
}
