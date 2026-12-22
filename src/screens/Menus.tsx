import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { SERVED_WEEKDAYS, YEAR, mealById } from '../../shared/config.ts'
import { addDays, closureOn, isEditable, isServed, mondayOf, nextServed } from '../../shared/rules.ts'
import { Dishes } from '../components/DayMenu.tsx'
import { DaySheet } from '../components/DaySheet.tsx'
import { Tray } from '../components/Tray.tsx'
import { Avatar, MealIcon } from '../components/ui.tsx'
import { cap, dayLong, dayMonth, weekLabel, weekdayName } from '../format.ts'
import { useStore } from '../store.tsx'

export function Menus() {
  const { state, planned, draft, setDays } = useStore()
  const current = mondayOf(nextServed(state.now.date) ?? YEAR.to)
  const [week, setWeek] = useState(current)
  const [day, setDay] = useState<string | null>(null)
  const days = SERVED_WEEKDAYS.map((d) => addDays(week, d - 1))
  const closed = days.every((d) => !isServed(d))

  return (
    <div className="page menus">
      <header className="row-head">
        <h1>Menus du {weekLabel(week)}</h1>
        <div className="steps">
          {week !== current && <button className="btn small" onClick={() => setWeek(current)}>Prochains repas</button>}
          <button className="icon-btn" aria-label="Semaine précédente" disabled={week <= YEAR.from} onClick={() => setWeek(addDays(week, -7))}><ChevronLeft size={22} /></button>
          <button className="icon-btn" aria-label="Semaine suivante" disabled={addDays(week, 7) > YEAR.to} onClick={() => setWeek(addDays(week, 7))}><ChevronRight size={22} /></button>
        </div>
      </header>
      {closed ? (
        <div className="blank"><p>{closureOn(days[0])?.label ?? 'La cantine est fermée'}. Aucun repas servi cette semaine.</p></div>
      ) : (
        <div className="menu-days">
          {days.map((d) => {
            const menu = state.menus.find((m) => m.date === d)
            return (
              <article key={d} className={d === state.now.date ? 'is-today' : ''}>
                <h2>{cap(weekdayName(d))}<small>{dayMonth(d)}</small></h2>
                {menu ? <><button className="tray-btn" aria-label={`Voir ${dayLong(d)}`} onClick={() => setDay(d)}><Tray menu={menu} date={d} /></button><Dishes menu={menu} /></> : <p className="muted">{closureOn(d)?.label ?? 'Fermé'}</p>}
                {menu && (
                  <div className="menu-kids">
                    {state.children.map((c) => {
                      const meal = planned(c.id, d)
                      const pending = draft(c.id, d) !== undefined
                      const can = isEditable(d, state.now)
                      if (!can && !meal) return null
                      return (
                        <button key={c.id} aria-label={`${c.name}, ${dayLong(d)} : ${meal ? mealById(meal)!.short : 'réserver le self'}`} disabled={!can} aria-pressed={!!meal} className={`chip ${meal ?? ''} ${pending ? 'pending' : ''}`}
                          onClick={() => setDays([{ childId: c.id, date: d, meal: meal ? null : 'self' }])}>
                          <Avatar id={c.id} size={26} />{c.name}{meal ? <MealIcon meal={meal} size={22} /> : <Plus size={16} strokeWidth={2.6} aria-hidden />}
                        </button>
                      )
                    })}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
      <DaySheet date={day} onClose={() => setDay(null)} />
      <p className="muted fine">Menus d'exemple servis au self. Les alertes suivent les allergènes cochés dans les réglages ; en cas d'allergie, la cuisine reste la référence.</p>
    </div>
  )
}
