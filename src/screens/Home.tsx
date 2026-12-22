import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Fragment, useState } from 'react'
import { DEADLINE_HOUR, MEALS, SERVED_WEEKDAYS, YEAR, mealById, type MealId } from '../../shared/config.ts'
import { addDays, closureOn, daysBetween, isEditable, isServed, mondayOf, nextServed, patternFor } from '../../shared/rules.ts'
import { DaySheet } from '../components/DaySheet.tsx'
import { Money } from '../components/Money.tsx'
import { Tray } from '../components/Tray.tsx'
import { Avatar, MealIcon } from '../components/ui.tsx'
import type { Dish } from '../../shared/types.ts'
import { cap, dayLong, euro, plural, weekLabel, weekdayShort } from '../format.ts'
import { go, link } from '../router.ts'
import { useStore } from '../store.tsx'

const WHERE: Record<MealId, string> = { self: 'au self', panier: 'avec un panier', fastfood: 'au fast-food' }
const inDays = (n: number) => (n === 0 ? "Aujourd'hui" : n === 1 ? 'Demain' : `Dans ${n} jours`)
const list = (names: string[]) => names.join(' et ')

export function Home() {
  const { state, planned, draft, setDays, setChildId } = useStore()
  const { date: today } = state.now
  const start = nextServed(today)
  const [week, setWeek] = useState(mondayOf(start ?? today))
  const [day, setDay] = useState<string | null>(null)

  const nextDate = state.bookings.find((b) => b.date >= today)?.date
  const closed = closureOn(today)
  const days = SERVED_WEEKDAYS.map((d) => addDays(week, d - 1))

  return (
    <div className="page home">
      {nextDate ? <NextMeal date={nextDate} when={`${inDays(daysBetween(today, nextDate))}${closed?.label.startsWith('Vacances') ? `, après les ${closed.label.replace('V', 'v')}` : ''}`} /> : (
        <section className="next">
          <div className="next-text">
            <h1>Aucun repas réservé pour l'instant.</h1>
            <p>{start ? `Prochain service : ${dayLong(start)}.` : `L'année ${YEAR.label} est terminée.`}</p>
            {start && <a className="btn" {...link('/reserver')}>Réserver des repas</a>}
          </div>
          {start && <Tray menu={state.menus.find((m) => m.date === start)} date={start} />}
        </section>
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
          {state.children.map((c) => {
            const free = days.filter((d) => isEditable(d, state.now))
            const nothing = free.length > 0 && free.every((d) => !planned(c.id, d))
            const usual = nothing ? free.flatMap((d) => { const meal = patternFor(c.pattern, d); return meal ? [{ childId: c.id, date: d, meal }] : [] }) : []
            return (
              <div className="week-child" key={c.id}>
                <h3><Avatar id={c.id} size={44} /><span>{c.name}<small>{c.grade}</small></span></h3>
                <div className="week-days">
                  {days.map((d) => {
                    const meal = planned(c.id, d)
                    const pending = draft(c.id, d) !== undefined
                    const can = isEditable(d, state.now)
                    const text = meal ? mealById(meal)!.short : !isServed(d) ? 'Fermé' : can ? 'Libre' : 'Pas de repas'
                    return (
                      <button key={d} className={`slot ${meal ?? ''} ${pending ? 'pending' : ''} ${can ? '' : 'locked'}`} disabled={!isServed(d)}
                        aria-label={`${c.name}, ${dayLong(d)} : ${text}${pending ? ', à valider' : ''}`}
                        onClick={() => { setChildId(c.id); setDay(d) }}>
                        <span className="slot-day">{weekdayShort(d).replace('.', '')}<b>{Number(d.slice(8))}</b></span>
                        <span className="slot-what">{meal ? <MealIcon meal={meal} size={34} /> : can ? <Plus size={24} strokeWidth={2.4} aria-hidden /> : null}<span>{text}</span></span>
                      </button>
                    )
                  })}
                </div>
                {usual.length > 0 && (
                  <div className="nudge">
                    <p>Rien de réservé pour {c.name} cette semaine.</p>
                    <button className="btn small" onClick={() => setDays(usual)}>Ajouter sa semaine type ({plural(usual.length, 'repas', 'repas')}, {euro(usual.reduce((s, u) => s + mealById(u.meal)!.price, 0))})</button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section>
        <h2>Porte-monnaie</h2>
        <ul className="funds">
          {state.children.map((c) => {
            const available = c.wallet - c.reserved
            const n = Math.max(0, Math.floor(available / MEALS[0].price))
            const low = available < c.alertAt
            return (
              <li key={c.id}>
                <header><Avatar id={c.id} size={32} /><b>{c.name}</b>{low && <span className="flag">Solde bas</span>}</header>
                <Money cents={available} className="amount" />
                <Stubs n={n} />
                <footer><span>{n ? `De quoi réserver ${plural(n, 'repas', 'repas')}` : 'Pas assez pour un repas'}</span>
                  <button className={`btn small ${low ? 'primary' : ''}`} onClick={() => { setChildId(c.id); go('/porte-monnaie') }} aria-label={`Recharger le porte-monnaie de ${c.name}`}>Recharger</button></footer>
              </li>
            )
          })}
        </ul>
      </section>
      <p className="muted fine">Vous pouvez réserver ou annuler jusqu'à la veille, {DEADLINE_HOUR}{'\u00a0'}h.</p>
      <DaySheet date={day} onClose={() => setDay(null)} />
    </div>
  )
}

function NextMeal({ date, when }: { date: string; when: string }) {
  const { state, booked } = useStore()
  const kids = state.children.flatMap((c) => { const meal = booked(c.id, date); return meal ? [{ ...c, meal }] : [] })
  const kinds = MEALS.filter((m) => kids.some((k) => k.meal === m.id))
  const [chosen, setChosen] = useState<MealId | null>(null)
  const [course, setCourse] = useState<Dish['course'] | null>(null)
  const meal = kinds.find((k) => k.id === chosen) ?? kinds[0]
  const menu = state.menus.find((m) => m.date === date)
  const dish = menu?.dishes.find((d) => d.course === course)
  const alerts = dish ? state.children.filter((c) => dish.allergens.some((a) => c.allergens.includes(a))).map((c) => c.name) : []
  return (
    <section className="next">
      <div className="next-text">
        <h1>{cap(dayLong(date))}</h1>
        <p className="next-when">{when}</p>
        <div className="next-kinds">
          {kinds.map((k) => {
            const who = kids.filter((c) => c.meal === k.id)
            const body = <>{who.map((c) => <Avatar key={c.id} id={c.id} size={32} />)}<span>{list(who.map((c) => c.name))} {WHERE[k.id]}</span></>
            return kinds.length > 1
              ? <button key={k.id} aria-pressed={k === meal} onClick={() => { setChosen(k.id); setCourse(null) }}>{body}</button>
              : <p key={k.id}>{body}</p>
          })}
        </div>
        {meal.id === 'self' && menu ? (
          <>
            <p className="sentence">
              {menu.dishes.map((d, i) => (
                <Fragment key={d.course}>
                  {i === 0 ? '' : i === menu.dishes.length - 1 ? ' et ' : ' '}
                  <span className="nb"><button aria-pressed={d === dish} onClick={() => setCourse(d === dish ? null : d.course)}>{i ? d.name.charAt(0).toLowerCase() + d.name.slice(1) : d.name}</button>{i === menu.dishes.length - 1 ? '.' : i === menu.dishes.length - 2 ? '' : ','}</span>
                </Fragment>
              ))}
            </p>
            <p className="next-info" aria-live="polite">
              {dish ? <>{dish.tags?.length ? `${cap(dish.tags.join(', '))}. ` : ''}{dish.allergens.length ? `Contient : ${dish.allergens.join(', ')}.` : 'Aucun allergène déclaré.'}{alerts.length > 0 && <b> Attention pour {list(alerts)}.</b>}</> : 'Touchez un plat pour le voir.'}
            </p>
          </>
        ) : <p className="sentence">{meal.about}.</p>}
      </div>
      <Tray key={meal.id} meal={meal.id} menu={menu} date={date} active={course} onPick={setCourse} />
    </section>
  )
}

/** Une rangée de tickets : ce que le solde permet encore de réserver. */
function Stubs({ n }: { n: number }) {
  return <span className="stubs" aria-hidden>{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < n ? 'full' : ''} />)}</span>
}
