import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { HUNGERS, SERVED_WEEKDAYS, YEAR } from '../../shared/config.ts'
import { addDays, closureOn, daysBetween, isCancellable, isEditable, mainOf, mondayOf, servedDishes } from '../../shared/rules.ts'
import type { Course, Menu } from '../../shared/types.ts'
import { DaySheet } from '../components/DayPanel.tsx'
import { Rate } from '../components/Rate.tsx'
import { PlateIcon, Tray } from '../components/Tray.tsx'
import { Vote } from '../components/Vote.tsx'
import { Avatar } from '../components/ui.tsx'
import { cap, dayLong, euro, low, monthName, weekLabel, weekdayShort } from '../format.ts'
import { link } from '../router.ts'
import { useFamily } from '../store.tsx'

const inDays = (n: number) => (n === 0 ? "Aujourd'hui" : n === 1 ? 'Demain' : `Dans ${n} jours`)

export function Home() {
  const { state, plan } = useFamily()
  const { date: today, hour } = state.now
  // Après 14 h, le repas du jour est passé : on montre le suivant.
  const next = state.plan.filter((p) => p.eats && (p.date > today || (p.date === today && hour < 14))).map((p) => p.date).sort()[0]
  const [week, setWeek] = useState(mondayOf(next ?? today))
  const [day, setDay] = useState<string | null>(null)
  const menus = new Map(state.menus.map((m) => [m.date, m]))
  const holiday = closureOn(today)?.label

  const poll = state.polls.find((p) => p.winner === null)
  const due = state.bills.filter((b) => !b.current && !b.paid)
  // Le dernier repas mangé, s'il est récent et pas encore noté.
  const last = state.children.flatMap((c) => {
    const p = state.plan.filter((x) => x.childId === c.id && x.eats && (x.date < today || (x.date === today && hour >= 13))).at(-1)
    return p && daysBetween(p.date, today) <= 14 && !state.ratings.some((r) => r.childId === c.id && r.date === p.date) ? [{ child: c, p }] : []
  })

  return (
    <div className="page home">
      {next ? <Next key={next} menu={menus.get(next)!} when={`${inDays(daysBetween(today, next))}${holiday?.startsWith('Vacances') ? `, après les ${low(holiday)}` : ''}`} /> : (
        <section className="next"><div className="next-text"><h1>Aucun repas prévu.</h1><p>Choisissez les jours où vos enfants mangent à la cantine.</p><a className="btn" {...link('/calendrier')}>Ouvrir le calendrier</a></div></section>
      )}

      <section>
        <header className="row-head">
          <h2>Du {weekLabel(week)}</h2>
          <div className="steps">
            <button className="icon-btn" aria-label="Semaine précédente" disabled={week <= YEAR.from} onClick={() => setWeek(addDays(week, -7))}><ChevronLeft size={20} /></button>
            <button className="icon-btn" aria-label="Semaine suivante" disabled={addDays(week, 7) > YEAR.to} onClick={() => setWeek(addDays(week, 7))}><ChevronRight size={20} /></button>
          </div>
        </header>
        <div className="week">
          {state.children.map((c) => (
            <div className="week-child" key={c.id}>
              <h3><Avatar id={c.id} size={44} /><span>{c.name}<small>{c.grade}</small></span></h3>
              <div className="week-days">
                {SERVED_WEEKDAYS.map((d) => addDays(week, d - 1)).map((d) => {
                  const menu = menus.get(d), p = plan(c.id, d)
                  const open = menu && !menu.closed
                  const eats = open && p?.eats
                  const text = eats ? mainOf(menu, p!.dish).name : open ? 'Ne mange pas' : 'Fermé'
                  return (
                    <button key={d} className={`slot ${eats ? p!.dish : ''} ${isCancellable(d, state.now) ? '' : 'locked'}`} disabled={!open} aria-label={`${c.name}, ${dayLong(d)} : ${text}`} onClick={() => setDay(d)}>
                      <span className="slot-day">{weekdayShort(d).replace('.', '')}<b>{Number(d.slice(8))}</b></span>
                      <span className="slot-what">{eats ? <PlateIcon name={text} size={54} /> : open && isEditable(d, state.now) ? <Plus size={24} strokeWidth={2.4} aria-hidden /> : null}{!open && <span>Fermé</span>}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {(poll || last.length > 0 || due.length > 0) && (
        <section className="todo">
          {last.map(({ child, p }) => {
            const name = mainOf(menus.get(p.date)!, p.dish).name
            return (
              <article className="card rate" key={child.id}>
                <header><PlateIcon name={name} size={76} /><div><h2>{child.name}, c'était bon ?</h2><p className="muted">{name}, {dayLong(p.date)}</p></div></header>
                <Rate child={child} date={p.date} />
              </article>
            )
          })}
          {due.map((b) => (
            <article className="card due" key={b.month}>
              <header><h2>Facture {/^[ao]/.test(monthName(b.month)) ? "d'" : 'de '}{monthName(b.month)}</h2><p className="muted">{b.lines.reduce((n, l) => n + l.meals, 0)} repas mangés</p></header>
              <p className="amount num">{euro(b.total)}</p>
              <a className="btn primary" {...link('/factures')}>Voir et régler</a>
            </article>
          ))}
          {poll && <Vote poll={poll} />}
        </section>
      )}
      <DaySheet date={day} onClose={() => setDay(null)} />
    </div>
  )
}

function Next({ menu, when }: { menu: Menu; when: string }) {
  const { state, plan } = useFamily()
  const [dish, setDish] = useState<Course | null>(null)
  const [edit, setEdit] = useState(false)
  const eaters = state.children.filter((c) => plan(c.id, menu.date)?.eats)
  const [kid, setKid] = useState(eaters[0].id)
  const child = eaters.find((c) => c.id === kid) ?? eaters[0]
  const p = plan(child.id, menu.date)!
  const dishes = servedDishes(menu, p.dish)
  const info = dishes.find((d) => d.course === dish)
  return (
    <section className="next">
      <div className="next-text">
        <h1>{cap(dayLong(menu.date))}</h1>
        <p className="next-when">{when}</p>
        <div className="next-kinds">
          {eaters.map((c) => (
            <button key={c.id} aria-pressed={c.id === child.id} onClick={() => { setKid(c.id); setDish(null) }}><Avatar id={c.id} size={32} />{c.name}</button>
          ))}
        </div>
        <p className="sentence">
          {dishes.map((d, i) => (
            <span key={d.course}>
              {i === 0 ? '' : i === dishes.length - 1 ? ' et ' : ' '}
              <span className="nb"><button aria-pressed={dish === d.course} onClick={() => setDish(dish === d.course ? null : d.course)}>{i ? low(d.name) : d.name}</button>{i === dishes.length - 1 ? '.' : i === dishes.length - 2 ? '' : ','}</span>
            </span>
          ))}
        </p>
        <p className="next-info" aria-live="polite">{info ? (info.allergens.length ? `Contient : ${info.allergens.join(', ')}.` : 'Aucun allergène déclaré.') : menu.note ?? `${HUNGERS[p.hunger - 1].label} pour ${child.name}.`}</p>
        <button className="btn" onClick={() => setEdit(true)}>Changer ce repas</button>
      </div>
      <Tray key={child.id} menu={menu} dish={p.dish} hunger={p.hunger} active={dish} onPick={setDish} />
      <DaySheet date={edit ? menu.date : null} onClose={() => setEdit(false)} />
    </section>
  )
}
