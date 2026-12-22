import type { Child } from '../../shared/types.ts'
import { useFamily } from '../store.tsx'
import { SCORES } from './ui.tsx'

/** Trois visages : l'enfant peut répondre lui-même. */
export function Rate({ child, date }: { child: Child; date: string }) {
  const { state, send, notify } = useFamily()
  const mine = state.ratings.find((r) => r.childId === child.id && r.date === date)?.score
  return (
    <div className="faces" role="group" aria-label={`L'avis de ${child.name}`}>
      {SCORES.map(({ score, label, Icon }) => (
        <button key={score} className={`face s${score}`} aria-pressed={mine === score}
          onClick={() => send('/ratings', { childId: child.id, date, score }).then(() => notify(`Merci ${child.name}, la cuisine a reçu ton avis.`)).catch((e) => notify(e.message))}>
          <Icon size={30} strokeWidth={2.2} aria-hidden />{label}
        </button>
      ))}
    </div>
  )
}
