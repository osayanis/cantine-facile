import { useState } from 'react'
import { VOTE_DAYS } from '../../../shared/config.ts'
import { addDays, mainOf } from '../../../shared/rules.ts'
import { PlateIcon } from '../../components/Tray.tsx'
import { Fault, useAction } from '../../components/ui.tsx'
import { cap, dayLong, dayMonth, low, plural } from '../../format.ts'
import { useKitchen } from '../../store.tsx'

export function Tastes() {
  const { state, send, notify } = useKitchen()
  const open = state.polls.filter((p) => p.winner === null)
  return (
    <div className="page tastes">
      <h1>Avis des élèves</h1>
      <div className="service-cols">
        <section>
          <h2>Les plats, du plus aimé au moins aimé</h2>
          <ol className="ranking">
            {state.tastes.filter((t) => t.votes >= 3).map((t, i) => (
              <li key={t.name}><span className="rank num">{i + 1}</span><PlateIcon name={t.name} size={52} />
                <div className="grow"><b>{t.name}</b><span className="bar"><i style={{ width: `${t.loved * 100}%` }} /><small className="num">{Math.round(t.loved * 100)} % l'ont adoré, {plural(t.votes, 'avis', 'avis')}</small></span></div></li>
            ))}
          </ol>
        </section>
        <section>
          <h2>Votes</h2>
          {state.polls.map((p) => {
            const total = p.counts.reduce((a, b) => a + b, 0)
            return (
              <article className="card" key={p.id}>
                <header><h3>{cap(dayLong(p.date))}</h3><p className="muted">{p.winner === null ? `${plural(total, 'vote')}, se ferme tout seul après le ${dayMonth(p.closes)}` : `Au menu : ${low(p.options[p.winner].name)}`}</p></header>
                <ul className="results">
                  {p.options.map((o, i) => <li key={o.name}><PlateIcon name={o.name} size={44} /><div className="grow">{o.name}<span className="bar"><i style={{ width: `${total ? (p.counts[i] / total) * 100 : 0}%` }} /><small className="num">{p.counts[i]}</small></span></div></li>)}
                </ul>
                {p.winner === null && <button className="btn" onClick={() => send('/kitchen/polls/close', { id: p.id }).then(() => notify('Vote fermé, le plat gagnant est au menu.')).catch((e) => notify(e.message))}>Fermer le vote maintenant</button>}
              </article>
            )
          })}
          <NewPoll key={open.length + state.polls.length} />
        </section>
      </div>
    </div>
  )
}

function NewPoll() {
  const { state, send, notify } = useKitchen()
  const { busy, error, run } = useAction()
  const taken = new Set(state.polls.map((p) => p.date))
  const days = state.menus.filter((m) => !m.closed && !taken.has(m.date) && addDays(m.date, -VOTE_DAYS) >= state.now.date).slice(0, 30)
  const dishes = [...new Set(state.menus.flatMap((m) => [mainOf(m, 'plat').name, m.alt.name]))].sort((a, b) => a.localeCompare(b))
  const [date, setDate] = useState(days[4]?.date ?? days[0]?.date ?? '')
  const [names, setNames] = useState(['', '', ''])
  if (!days.length) return null
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); run(async () => { await send('/kitchen/polls', { date, options: names.filter(Boolean) }); notify('Vote ouvert : les familles le voient sur leur accueil.') }) }}>
      <h3>Faire voter les élèves</h3>
      <label className="field">Pour le repas du<select value={date} onChange={(e) => setDate(e.target.value)}>{days.map((m) => <option key={m.date} value={m.date}>{dayLong(m.date)}</option>)}</select></label>
      {names.map((v, i) => <label className="field" key={i}>{i < 2 ? `Plat ${i + 1}` : 'Plat 3, facultatif'}<select required={i < 2} value={v} onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))}><option value="">Choisir</option>{dishes.map((d) => <option key={d} disabled={names.includes(d) && d !== v}>{d}</option>)}</select></label>)}
      {error && <Fault text={error} />}
      <button className="btn primary" disabled={busy}>Ouvrir le vote</button>
    </form>
  )
}
