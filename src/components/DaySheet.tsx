import { useState } from 'react'
import { DEADLINE_HOUR, MEALS, mealById, type MealId } from '../../shared/config.ts'
import { addDays, isEditable } from '../../shared/rules.ts'
import type { Dish } from '../../shared/types.ts'
import { cap, dayLong, euro, plural } from '../format.ts'
import { useStore } from '../store.tsx'
import { Dishes } from './DayMenu.tsx'
import { Review } from './Review.tsx'
import { Tray } from './Tray.tsx'
import { Avatar, MealIcon, Sheet } from './ui.tsx'

/** Tout ce qu'on peut savoir et changer pour un jour, sans quitter l'écran. */
export function DaySheet({ date, onClose }: { date: string | null; onClose: () => void }) {
  return <Sheet open={!!date} onClose={onClose} label={date ? cap(dayLong(date)) : 'Jour'}>{date && <Body date={date} onClose={onClose} />}</Sheet>
}

function Body({ date, onClose }: { date: string; onClose: () => void }) {
  const { state, planned, setDays, count } = useStore()
  const [checking, setChecking] = useState(false)
  const [dish, setDish] = useState<Dish['course'] | null>(null)
  const [look, setLook] = useState<MealId>(() => state.children.map((c) => planned(c.id, date)).find(Boolean) ?? 'self')
  const menu = state.menus.find((m) => m.date === date)
  const can = isEditable(date, state.now)

  if (checking) return <Review onDone={onClose} />
  return (
    <div className="day-sheet">
      <header>
        <h2>{cap(dayLong(date))}</h2>
        <p className="muted">{can ? `Modifiable jusqu'au ${dayLong(addDays(date, -1))}, ${DEADLINE_HOUR}\u00a0h` : "Ce jour n'est plus modifiable"}</p>
      </header>
      <div className="day-scroll">
        <Tray key={look} meal={look} menu={menu} date={date} active={dish} onPick={setDish} />
        {state.children.map((c) => {
          const meal = planned(c.id, date)
          return (
            <fieldset key={c.id} className="kid-pick" disabled={!can}>
              <legend><Avatar id={c.id} size={28} />{c.name}</legend>
              <div className="opts four">
                {MEALS.map((m) => (
                  <label key={m.id} className={`opt ${m.id} ${meal === m.id ? 'on' : ''}`}>
                    <input type="radio" name={`d${c.id}`} checked={meal === m.id} onChange={() => { setDays([{ childId: c.id, date, meal: m.id }]); setLook(m.id) }} />
                    <MealIcon meal={m.id} size={26} />{m.short}
                  </label>
                ))}
                <label className={`opt ${meal ? '' : 'on'}`}><input type="radio" name={`d${c.id}`} checked={!meal} onChange={() => setDays([{ childId: c.id, date, meal: null }])} />Aucun</label>
              </div>
            </fieldset>
          )
        })}
        {look === 'self' && menu ? <Dishes menu={menu} active={dish} onPick={setDish} /> : <p className="muted">{mealById(look)!.about}, {euro(mealById(look)!.price)}.</p>}
      </div>
      {count > 0
        ? <button className="btn primary" onClick={() => setChecking(true)}>Vérifier {plural(count, 'modification')}</button>
        : <button className="btn" onClick={onClose}>Fermer</button>}
    </div>
  )
}
