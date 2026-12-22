import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { DEADLINE_HOUR, MEALS, SERVED_WEEKDAYS, YEAR, mealById, type MealId } from '../../shared/config.ts'
import { addDays, closureOn, daysBetween, isEditable, isServed, mondayOf, nextServed, patternFor } from '../../shared/rules.ts'
import { Dishes } from '../components/DayMenu.tsx'
import { DaySheet } from '../components/DaySheet.tsx'
import { Money } from '../components/Money.tsx'
import { Tray } from '../components/Tray.tsx'
import { MealIcon } from '../components/ui.tsx'
import type { Dish } from '../../shared/types.ts'
import { cap, dayLong, dayMonth, euro, plural, weekLabel, weekdayShort } from '../format.ts'
import { go, link } from '../router.ts'
import { useStore } from '../store.tsx'

const WHERE: Record<MealId, string> = { self: 'au self', panier: 'un panier repas', fastfood: 'au fast-food' }
const inDays = (n: number) => (n === 0 ? "Aujourd'hui" : n === 1 ? 'Demain' : `Dans ${n} jours`)
const list = (names: string[]) => names.join(' et ')

export function Home() {
  const { state, booked, planned, draft, setDays, setChildId } = useStore()
  const { date: today } = state.now
  const start = nextServed(today)
  const [week, setWeek] = useState(mondayOf(start ?? today))
  const [day, setDay] = useState<string | null>(null)

  const nextDate = state.bookings.find((b) => b.date >= today)?.date
  const next = state.bookings.filter((b) => b.date === nextDate)
  const closed = closureOn(today)
  // Une phrase par type de repas : « Noé et Léa mangent au self. »
  const phrases = MEALS.flatMap((m) => {
    const names = next.filter((b) => b.meal === m.id).map((b) => state.children.find((c) => c.id === b.childId)!.name)
    return names.length ? [`${list(names)} ${names.length > 1 ? 'mangent' : 'mange'} ${WHERE[m.id]}`] : []
  })

  const days = SERVED_WEEKDAYS.map((d) => addDays(week, d - 1))

  return (
    <div className="page home">
      {nextDate ? <NextMeal date={nextDate} title={`${cap(dayLong(nextDate))}, ${list(phrases)}.`} when={`${inDays(daysBetween(today, nextDate))}${closed?.label.startsWith('Vacances') ? `, après les ${closed.label.replace('V', 'v')}` : ''}`} /> : (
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
          <h2>Semaine du {weekLabel(week)}</h2>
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
                <h3>{c.name}<small>{c.grade}</small></h3>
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
                        <span className="slot-day">{weekdayShort(d)} {Number(d.slice(8))}</span>
                        {meal ? <MealIcon meal={meal} size={20} /> : can ? <Plus size={18} aria-hidden /> : <span className="dash" />}
                        <span className="slot-text">{text}</span>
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
            const last = state.bookings.filter((b) => b.childId === c.id && b.date >= today).at(-1)
            return (
              <li key={c.id}>
                <span className="grow">
                  <b>{c.name}</b>
                  <small>{available < c.alertAt ? 'Solde bas, ' : ''}{available >= MEALS[0].price ? `de quoi réserver ${plural(Math.floor(available / MEALS[0].price), 'repas', 'repas')}` : 'pas assez pour un repas'}{last && booked(c.id, last.date) ? `, réservé jusqu'au ${dayMonth(last.date)}` : ''}</small>
                </span>
                <Money cents={available} className={`amount ${available < c.alertAt ? 'low' : ''}`} />
                <button className="btn small" onClick={() => { setChildId(c.id); go('/porte-monnaie') }} aria-label={`Recharger le porte-monnaie de ${c.name}`}>Recharger</button>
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

function NextMeal({ date, title, when }: { date: string; title: string; when: string }) {
  const { state, booked } = useStore()
  const kids = state.children.flatMap((c) => { const meal = booked(c.id, date); return meal ? [{ ...c, meal }] : [] })
  const kinds = [...new Set(kids.map((k) => k.meal))]
  const [chosen, setChosen] = useState<MealId | null>(null)
  const [dish, setDish] = useState<Dish['course'] | null>(null)
  const meal = chosen && kinds.includes(chosen) ? chosen : kinds[0]
  const menu = state.menus.find((m) => m.date === date)
  const picked = menu?.dishes.find((d) => d.course === dish)
  return (
    <section className="next">
      <div className="next-text">
        <h1>{title}</h1>
        <p>{when}</p>
        {kinds.length > 1 && (
          <div className="next-kinds">{kinds.map((k) => <button key={k} aria-pressed={k === meal} onClick={() => setChosen(k)}><MealIcon meal={k} />{kids.filter((c) => c.meal === k).map((c) => c.name).join(' et ')}</button>)}</div>
        )}
        {meal === 'self' && menu ? <Dishes menu={menu} active={dish} onPick={setDish} /> : <p>{mealById(meal)!.about}</p>}
      </div>
      <Tray key={meal} meal={meal} menu={menu} date={date} active={dish} onPick={setDish} />
      {meal === 'self' && menu && <p className="next-line" aria-live="polite">{picked ? `${picked.name}. ${picked.allergens.length ? `Contient : ${picked.allergens.join(', ')}.` : 'Aucun allergène déclaré.'}` : menu.dishes.map((d, i) => (i ? d.name.charAt(0).toLowerCase() + d.name.slice(1) : d.name)).join(', ')}</p>}
    </section>
  )
}
