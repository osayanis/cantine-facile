import { ChevronLeft, ChevronRight, CopyCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CLOSURES, DEADLINE_HOUR, MEALS, YEAR, mealById, type MealId } from '../../shared/config.ts'
import { addMonths, closureOn, isEditable, isServed, monthDays, nextServed, patternFor, weekday } from '../../shared/rules.ts'
import type { Change } from '../../shared/types.ts'
import { DayMenu } from '../components/DayMenu.tsx'
import { Review } from '../components/Review.tsx'
import { ChildTabs, MealIcon } from '../components/ui.tsx'
import { cap, dayLong, dayMonth, euro, monthName, monthYear, of } from '../format.ts'
import { useStore } from '../store.tsx'

const HEAD = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']

export function Book() {
  const { state, child, childId, planned, booked, draft, setDays, notify } = useStore()
  const [focus, setFocus] = useState<string>(() => sessionStorage.getItem('cf-day') ?? nextServed(state.now.date) ?? YEAR.to)
  const [month, setMonth] = useState(focus.slice(0, 7))
  const [meal, setMeal] = useState<MealId>('self')
  const [both, setBoth] = useState(false)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => sessionStorage.removeItem('cf-day'), [])

  const others = state.children.filter((c) => c.id !== childId)
  const targets = both ? state.children : [child]
  const days = monthDays(month)
  const open = days.filter((d) => isEditable(d, state.now))
  const min = YEAR.from.slice(0, 7), max = YEAR.to.slice(0, 7)
  const move = (n: number) => { const m = addMonths(month, n); if (m >= min && m <= max) setMonth(m) }
  const paint = (dates: string[], value: MealId | null) => setDays(targets.flatMap((c) => dates.map((date): Change => ({ childId: c.id, date, meal: value }))))

  const tapDay = (d: string) => {
    setFocus(d)
    if (isEditable(d, state.now)) paint([d], planned(childId, d) === meal ? null : meal)
  }
  const tapColumn = (n: number) => {
    const col = open.filter((d) => weekday(d) === n)
    if (!col.length) return
    // On complète les trous d'abord : un repas d'un autre type déjà prévu n'est pas remplacé par surprise.
    const empty = col.filter((d) => !planned(childId, d))
    if (empty.length) paint(empty, meal)
    else paint(col, col.every((d) => planned(childId, d) === meal) ? null : meal)
  }
  const fillUsual = () => {
    const list = targets.flatMap((c) => open.flatMap((date): Change[] => {
      const m = patternFor(c.pattern, date)
      return m && !planned(c.id, date) ? [{ childId: c.id, date, meal: m }] : []
    }))
    if (list.length) setDays(list)
    else notify(open.length ? 'La semaine type est déjà en place sur ce mois.' : 'Plus aucun jour à réserver ce mois-ci.')
  }

  const closures = CLOSURES.filter((c) => c.from.slice(0, 7) <= month && c.to.slice(0, 7) >= month)
  const active = mealById(meal)!

  return (
    <div className="page book">
      <div className="book-main">
        <h1 className="sr">Réserver</h1>
        <ChildTabs />
        <fieldset className="meals">
          <legend className="sr">Type de repas à placer sur le calendrier</legend>
          {MEALS.map((m) => (
            <label key={m.id} className={`meal ${m.id} ${meal === m.id ? 'on' : ''}`}>
              <input type="radio" name="meal" checked={meal === m.id} onChange={() => setMeal(m.id)} />
              <MealIcon meal={m.id} size={22} />
              <b>{m.short}</b>
              <span className="num">{euro(m.price)}</span>
            </label>
          ))}
        </fieldset>
        <p className="muted meal-about">{active.name} ({active.place.toLowerCase()}). {active.about}.</p>

        <section className="cal" aria-label="Calendrier"
          onTouchStart={(e) => { swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }}
          onTouchEnd={(e) => {
            if (!swipe.current) return
            const dx = e.changedTouches[0].clientX - swipe.current.x, dy = e.changedTouches[0].clientY - swipe.current.y
            if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) move(dx < 0 ? 1 : -1)
            swipe.current = null
          }}>
          <header className="row-head">
            <h2 aria-live="polite">{cap(monthYear(month))}</h2>
            <div className="steps">
              <button className="icon-btn" aria-label="Mois précédent" disabled={month <= min} onClick={() => move(-1)}><ChevronLeft size={22} /></button>
              <button className="icon-btn" aria-label="Mois suivant" disabled={month >= max} onClick={() => move(1)}><ChevronRight size={22} /></button>
            </div>
          </header>
          <div className="grid">
            {HEAD.map((h, i) => {
              const usable = open.some((d) => weekday(d) === i + 1)
              return usable
                ? <button key={h} className="col-head" onClick={() => tapColumn(i + 1)} aria-label={`Tous les ${h}s ${/^[ao]/.test(monthName(month)) ? "d'" : 'de '}${monthName(month)}`}>{h.slice(0, 3)}</button>
                : <span key={h} className="col-head off" aria-hidden>{h.slice(0, 3)}</span>
            })}
            {days.map((d, i) => {
              const style = i === 0 ? { gridColumnStart: weekday(d) } : undefined
              const n = Number(d.slice(8))
              const today = d === state.now.date
              if (!isServed(d)) return <span key={d} style={style} className={`day off ${today ? 'today' : ''}`} title={closureOn(d)?.label}><span>{n}</span></span>
              const was = booked(childId, d), will = planned(childId, d)
              const pending = draft(childId, d) !== undefined
              const show = will ?? was
              const status = pending ? (will ? `${mealById(will)!.short}, à valider` : 'annulation à valider') : will ? `${mealById(will)!.short} réservé` : 'aucun repas'
              return (
                <button key={d} style={style} onClick={() => tapDay(d)} aria-pressed={!!will} aria-label={`${dayLong(d)}, ${status}`}
                  className={`day ${show ?? ''} ${pending ? 'pending' : ''} ${pending && !will ? 'removing' : ''} ${isEditable(d, state.now) ? '' : 'locked'} ${d === focus ? 'focus' : ''} ${today ? 'today' : ''}`}>
                  <span>{n}</span>
                  {show && <MealIcon meal={show} size={17} />}
                </button>
              )
            })}
          </div>
          {closures.map((c) => <p className="closure" key={c.from}>{c.label}{c.from === c.to ? `, ${dayMonth(c.from)}` : ` : du ${dayMonth(c.from)} au ${dayMonth(c.to)}`}</p>)}
        </section>

        <div className="quick">
          <button className="btn" onClick={fillUsual} disabled={!open.length}><CopyCheck size={18} aria-hidden />Remplir avec {both ? 'les semaines types' : `la semaine type ${of(child.name)}`}</button>
          {others.length > 0 && (
            <label className="switch">
              <input type="checkbox" role="switch" checked={both} onChange={(e) => setBoth(e.target.checked)} />
              <span>Réserver aussi pour {others.map((o) => o.name).join(' et ')}</span>
            </label>
          )}
          <p className="muted fine">Touchez « lun », « mar », « jeu » ou « ven » pour remplir toute la colonne. Modifiable jusqu'à la veille, {DEADLINE_HOUR}{'\u00a0'}h.</p>
        </div>
      </div>
      <aside className="book-side">
        <div className="desk-review"><Review /></div>
        <DayMenu date={focus} />
      </aside>
    </div>
  )
}
