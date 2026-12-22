import { X } from 'lucide-react'
import { TOPUP_MIN, mealById } from '../../shared/config.ts'
import { dayShort, euro, of, plural } from '../format.ts'
import { useStore } from '../store.tsx'
import { Money } from './Money.tsx'
import { Avatar, Fault, MealIcon, useAction } from './ui.tsx'

export function Review({ onDone }: { onDone?: () => void }) {
  const { review, count, total, setDays, clearDrafts, submit, send } = useStore()
  const { busy, error, run } = useAction()

  if (!count) return (
    <div className="review empty">
      <h2>Vos modifications</h2>
      <p>Touchez un jour pour ajouter un repas, encore une fois pour l'enlever. Glissez sur plusieurs jours pour les remplir d'un trait. Rien n'est enregistré avant votre validation.</p>
    </div>
  )

  const short = review.filter((r) => r.after < 0 && r.delta > 0)
  // Arrondi à l'euro supérieur, sans descendre sous le minimum de rechargement.
  const topups = short.map((r) => ({ child: r.child, amount: Math.max(TOPUP_MIN, Math.ceil(-r.after / 100) * 100) }))

  return (
    <div className="review">
      <h2>Vos modifications</h2>
      <div className="review-scroll">
        {review.map(({ child, lines, after }) => (
          <section key={child.id}>
            <h3><Avatar id={child.id} size={28} />{child.name}</h3>
            <ul>
              {lines.map((l) => (
                <li key={l.date} className={l.after ? '' : 'gone'}>
                  <span className={`dot ${l.meal}`}><MealIcon meal={l.meal} size={24} /></span>
                  <span className="grow">
                    <b>{dayShort(l.date)}</b>
                    <small>{!l.after ? 'Repas annulé' : l.before ? `${mealById(l.before)!.short} devient ${mealById(l.after)!.short}` : mealById(l.after)!.short}</small>
                  </span>
                  <span className="num">{l.delta > 0 && l.before ? '+' : ''}{euro(l.delta)}</span>
                  <button className="icon-btn" aria-label={`Ne pas modifier le ${dayShort(l.date)}`} onClick={() => setDays([{ childId: child.id, date: l.date, meal: l.before }])}><X size={16} /></button>
                </li>
              ))}
            </ul>
            <p className={`after ${after < 0 ? 'neg' : ''}`}><span>Solde {of(child.name)} après</span><span className="num">{euro(after)}</span></p>
          </section>
        ))}
      </div>
      <div className="review-foot">
        <p className="total"><span>{total < 0 ? 'Montant libéré' : 'Total'}</span><Money cents={Math.abs(total)} /></p>
        {error && <Fault text={error} />}
        {topups.length > 0 ? (
          <>
            <p className="note">{topups.map((t) => `Il manque ${euro(-review.find((r) => r.child === t.child)!.after)} pour ${t.child.name}.`).join(' ')} Le paiement est simulé.</p>
            <button className="btn primary" disabled={busy} onClick={() => run(async () => {
              for (const t of topups) await send('/topups', { childId: t.child.id, amount: t.amount })
              await submit()
              onDone?.()
            })}>{busy ? 'Un instant…' : `Recharger ${euro(topups.reduce((s, t) => s + t.amount, 0))} et valider`}</button>
          </>
        ) : (
          <button className="btn primary" disabled={busy} onClick={() => run(async () => { await submit(); onDone?.() })}>
            {busy ? 'Enregistrement…' : `Valider ${plural(count, 'modification')}`}
          </button>
        )}
        <button className="btn quiet" disabled={busy} onClick={() => { clearDrafts(); onDone?.() }}>Tout effacer</button>
      </div>
    </div>
  )
}
