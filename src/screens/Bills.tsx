import { Check, Download, FileText } from 'lucide-react'
import { PRICE } from '../../shared/config.ts'
import type { Bill } from '../../shared/types.ts'
import { Avatar, Fault, useAction } from '../components/ui.tsx'
import { cap, dayMonth, euro, monthYear, plural } from '../format.ts'
import { link } from '../router.ts'
import { useFamily } from '../store.tsx'

export function Bills() {
  const { state } = useFamily()
  const month = state.now.date.slice(0, 7)
  const current: Bill = state.bills.find((b) => b.current) ?? { month, current: true, lines: [], total: 0, paid: null }
  const due = state.bills.filter((b) => !b.current && !b.paid)
  const paid = state.bills.filter((b) => b.paid)
  return (
    <div className="page">
      <header className="row-head wrap">
        <h1>Factures</h1>
        <div className="steps">
          <a className="btn small" {...link('/recapitulatif')}><FileText size={16} aria-hidden />Récapitulatif</a>
          <a className="btn small" href="/api/repas.csv" download><Download size={16} aria-hidden />CSV</a>
        </div>
      </header>
      <div className="bills">
        {due.map((b) => <Ticket key={b.month} bill={b} />)}
        <Ticket bill={current} />
      </div>
      <p className="muted fine">Un repas coûte {euro(PRICE)}. Vous payez à la fin du mois ce qui a été mangé, rien d'avance.</p>
      {paid.length > 0 && (
        <section>
          <h2>Déjà réglées</h2>
          <ul className="paid">
            {paid.map((b) => (
              <li key={b.month}><span className="dot"><Check size={20} strokeWidth={2.6} aria-hidden /></span><span className="grow">{cap(monthYear(b.month))}<small>{plural(b.lines.reduce((n, l) => n + l.meals, 0), 'repas', 'repas')}, réglée le {dayMonth(b.paid!)}</small></span><b className="num">{euro(b.total)}</b></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function Ticket({ bill: b }: { bill: Bill }) {
  const { state, send, notify } = useFamily()
  const { busy, error, run } = useAction()
  return (
    <section className={`bill ${b.current ? '' : 'due'}`}>
      <header><h2>{cap(monthYear(b.month))}</h2><p>{b.current ? `En cours, au ${dayMonth(state.now.date)}` : 'À régler'}</p></header>
      <p className="amount num">{euro(b.total)}</p>
      <ul>
        {state.children.map((c) => { const l = b.lines.find((x) => x.childId === c.id); return <li key={c.id}><Avatar id={c.id} size={32} /><span className="grow">{c.name}</span><span>{plural(l?.meals ?? 0, 'repas', 'repas')}</span><b className="num">{euro(l?.total ?? 0)}</b></li> })}
      </ul>
      {error && <Fault text={error} />}
      {!b.current && <><button className="btn" disabled={busy} onClick={() => run(async () => { await send('/payments', { month: b.month }); notify(`Facture réglée : ${euro(b.total)}.`) })}>Régler {euro(b.total)}</button><small>Démonstration : aucun paiement réel n'est effectué.</small></>}
    </section>
  )
}
