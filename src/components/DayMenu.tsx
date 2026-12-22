import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import type { Dish, Menu } from '../../shared/types.ts'
import { cap, dayLong } from '../format.ts'
import { useStore } from '../store.tsx'
import { Tray } from './Tray.tsx'

type Course = Dish['course']

/** Liste des plats, reliée au dessin du plateau : toucher l'un montre l'autre. */
export function Dishes({ menu, active, onPick }: { menu: Menu; active?: Course | null; onPick?: (c: Course | null) => void }) {
  const { state } = useStore()
  return (
    <ul className="dishes">
      {menu.dishes.map((d) => {
        const warn = state.children.flatMap((c) => {
          const hits = d.allergens.filter((a) => c.allergens.includes(a))
          return hits.length ? [`${c.name} : ${hits.join(', ')}`] : []
        })
        const body = <>
          <span>{d.name}</span>
          {d.tags?.map((t) => <small className="tag" key={t}>{t}</small>)}
          {warn.length > 0 && <small className="warn"><TriangleAlert size={14} aria-hidden />{warn.join(' ; ')}</small>}
          {active === d.course && <small className="contains">{d.allergens.length ? `Contient : ${d.allergens.join(', ')}` : 'Aucun allergène déclaré'}</small>}
        </>
        return (
          <li key={d.course} className={active === d.course ? 'on' : ''}>
            {onPick ? <button aria-expanded={active === d.course} onClick={() => onPick(active === d.course ? null : d.course)}>{body}</button> : <div>{body}</div>}
          </li>
        )
      })}
    </ul>
  )
}

export function DayMenu({ date }: { date: string }) {
  const { state, childId, planned } = useStore()
  const [dish, setDish] = useState<Course | null>(null)
  const menu = state.menus.find((m) => m.date === date)
  const meal = planned(childId, date) ?? 'self'
  return (
    <section className="day-menu">
      <h2>{cap(dayLong(date))}</h2>
      {menu ? (
        <>
          <Tray key={date + meal} meal={meal} menu={menu} date={date} active={dish} onPick={setDish} />
          {meal === 'self' && <Dishes menu={menu} active={dish} onPick={setDish} />}
        </>
      ) : <p className="muted">Pas de service ce jour-là.</p>}
    </section>
  )
}
