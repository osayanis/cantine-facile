import { ArrowLeftRight, Download, FileText, Plus } from 'lucide-react'
import { useState } from 'react'
import { MEALS, TOPUP_MAX, TOPUP_MIN, mealById, type MealId } from '../../shared/config.ts'
import { Money } from '../components/Money.tsx'
import { ChildTabs, Fault, MealIcon, useAction } from '../components/ui.tsx'
import { cap, dayShort, euro, monthYear, of } from '../format.ts'
import { link } from '../router.ts'
import { useStore } from '../store.tsx'

const parse = (v: string) => { const n = Number(v.replace(',', '.').replace(/[\s€]/g, '')); return v.trim() && Number.isFinite(n) ? Math.round(n * 100) : 0 }

export function Wallet() {
  const { child } = useStore()
  const available = child.wallet - child.reserved
  return (
    <div className="page wallet">
      <h1 className="sr">Porte-monnaie</h1>
      <ChildTabs />
      <div className="wallet-cols">
        <div className="stack" key={child.id}>
          <dl className="balance">
            <div><dt>Porte-monnaie</dt><dd><Money cents={child.wallet} /></dd></div>
            <div><dt>Réservations à venir</dt><dd className="num">{euro(-child.reserved)}</dd></div>
            <div className={`sum ${available < child.alertAt ? 'low' : ''}`}><dt>Solde disponible</dt><dd><Money cents={available} /></dd></div>
          </dl>
          <TopUp />
          <Transfer />
        </div>
        <Operations />
      </div>
    </div>
  )
}

function TopUp() {
  const { child, send, notify } = useStore()
  const { busy, error, run } = useAction()
  const price = MEALS[0].price
  const [value, setValue] = useState(String(price / 10).replace('.', ','))
  const cents = parse(value)
  const valid = cents >= TOPUP_MIN && cents <= TOPUP_MAX
  return (
    <form className="block" onSubmit={(e) => {
      e.preventDefault()
      run(async () => { await send('/topups', { childId: child.id, amount: cents }); notify(`${euro(cents)} ajoutés pour ${child.name}.`) })
    }}>
      <h2>Recharger</h2>
      <div className="picks">
        {[5, 10, 20].map((n) => (
          <button type="button" key={n} className={`pick ${cents === n * price ? 'on' : ''}`} aria-pressed={cents === n * price} onClick={() => setValue(((n * price) / 100).toFixed(2).replace('.', ','))}>
            <b>{n} repas</b><span className="num">{euro(n * price)}</span>
          </button>
        ))}
      </div>
      <label className="field">Autre montant, en euros<input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={!valid} /></label>
      {!valid && <p className="muted fine">Entre {euro(TOPUP_MIN)} et {euro(TOPUP_MAX)}.</p>}
      {error && <Fault text={error} />}
      <button className="btn primary" disabled={!valid || busy}>{busy ? 'Un instant…' : valid ? `Recharger ${euro(cents)}` : 'Recharger'}</button>
      <p className="muted fine">Démonstration : aucun paiement réel n'est effectué.</p>
    </form>
  )
}

function Transfer() {
  const { state, child, send, notify } = useStore()
  const { busy, error, run } = useAction()
  const others = state.children.filter((c) => c.id !== child.id)
  const [to, setTo] = useState(others[0]?.id)
  const [value, setValue] = useState('')
  const max = child.wallet - child.reserved
  const cents = parse(value)
  const target = others.find((o) => o.id === to)
  if (!target || max <= 0) return null
  return (
    <details className="block fold">
      <summary><ArrowLeftRight size={18} aria-hidden />Transférer vers {others.length === 1 ? target.name : 'un autre enfant'}</summary>
      <form onSubmit={(e) => {
        e.preventDefault()
        run(async () => { await send('/transfers', { from: child.id, to, amount: cents }); setValue(''); notify(`${euro(cents)} transférés à ${target.name}.`) })
      }}>
        {others.length > 1 && <label className="field">Vers<select value={to} onChange={(e) => setTo(Number(e.target.value))}>{others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
        <label className="field">Montant, en euros ({euro(max)} disponibles)<input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="10,00" /></label>
        {error && <Fault text={error} />}
        <button className="btn" disabled={busy || cents <= 0 || cents > max}>Transférer</button>
      </form>
    </details>
  )
}

function Operations() {
  const { state, child } = useStore()
  const [all, setAll] = useState(false)
  const mine = state.transactions.filter((t) => t.childId === child.id)
  const months = [...new Set(mine.map((t) => t.date.slice(0, 7)))]
  const shown = all ? months : months.slice(0, 2)
  const mealOf = new Map(state.bookings.filter((b) => b.childId === child.id).map((b) => [b.date, b.meal as MealId]))
  return (
    <section className="ops">
      <header className="row-head">
        <h2>Opérations {of(child.name)}</h2>
        <div className="steps">
          <a className="btn small" {...link('/recapitulatif')}><FileText size={16} aria-hidden />Récapitulatif</a>
          <a className="btn small" href="/api/operations.csv" download><Download size={16} aria-hidden />CSV</a>
        </div>
      </header>
      {!mine.length && <p className="muted">Aucune opération. Elles apparaîtront après le premier rechargement.</p>}
      {shown.map((m) => (
        <div key={m}>
          <h3>{cap(monthYear(m))}</h3>
          <ul className="tx">
            {mine.filter((t) => t.date.startsWith(m)).map((t) => {
              const meal = t.kind === 'meal' ? mealOf.get(t.date) : undefined
              return (
                <li key={t.id}>
                  <span className={`dot ${meal ?? ''}`}>{meal ? <MealIcon meal={meal} size={15} /> : t.kind === 'transfer' ? <ArrowLeftRight size={15} aria-hidden /> : <Plus size={15} aria-hidden />}</span>
                  <span className="grow">{meal ? mealById(meal)!.name + ', ' + mealById(meal)!.place.toLowerCase() : t.label}<small>{dayShort(t.date)}</small></span>
                  <span className={`num ${t.amount > 0 ? 'plus' : ''}`}>{t.amount > 0 ? '+' : ''}{euro(t.amount)}</span>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      {!all && months.length > 2 && <button className="btn" onClick={() => setAll(true)}>Voir les mois précédents</button>}
    </section>
  )
}
