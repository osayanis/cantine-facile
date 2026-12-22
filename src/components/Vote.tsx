import type { Poll } from '../../shared/types.ts'
import { dayLong, dayMonth, low, plural } from '../format.ts'
import { useFamily } from '../store.tsx'
import { PlateIcon } from './Tray.tsx'
import { Avatar } from './ui.tsx'

/** Une voix par enfant. Les résultats n'apparaissent qu'après avoir voté. */
export function Vote({ poll }: { poll: Poll }) {
  const { state, send, notify } = useFamily()
  const total = poll.counts.reduce((a, b) => a + b, 0)
  const voted = Object.keys(poll.mine).length > 0
  return (
    <article className="card vote">
      <header><h2>Quel plat {dayLong(poll.date)} ?</h2><p className="muted">Une voix par enfant, jusqu'au {dayMonth(poll.closes)}. Le gagnant est cuisiné.</p></header>
      <ul>
        {poll.options.map((o, i) => {
          const share = total ? Math.round((poll.counts[i] / total) * 100) : 0
          return (
            <li key={o.name}>
              <PlateIcon name={o.name} size={64} />
              <div className="grow"><b>{o.name}</b>{voted && <span className="bar"><i style={{ width: `${share}%` }} /><small className="num">{share} %</small></span>}</div>
              <span className="voters">
                {state.children.map((c) => (
                  <button key={c.id} aria-pressed={poll.mine[c.id] === i} aria-label={`${c.name} vote pour : ${o.name}`}
                    onClick={() => send('/votes', { pollId: poll.id, childId: c.id, choice: i }).then(() => notify(`${c.name} a voté : ${low(o.name)}.`)).catch((e) => notify(e.message))}><Avatar id={c.id} size={40} /></button>
                ))}
              </span>
            </li>
          )
        })}
      </ul>
      {voted && <p className="muted fine">{plural(total, 'vote')} pour l'instant.</p>}
    </article>
  )
}
