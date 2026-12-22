import { TriangleAlert } from 'lucide-react'
import type { Dish } from '../../shared/types.ts'
import { cap, dayLong } from '../format.ts'
import { useStore } from '../store.tsx'

/** Enfants concernés par un allergène du plat. */
export function useWarnings() {
  const { state } = useStore()
  return (dish: Dish) => state.children.flatMap((c) => {
    const hits = dish.allergens.filter((a) => c.allergens.includes(a))
    return hits.length ? [`${c.name} : ${hits.join(', ')}`] : []
  })
}

export function DishLine({ dish }: { dish: Dish }) {
  const warn = useWarnings()(dish)
  return (
    <li className={warn.length ? 'warned' : ''}>
      <span>{dish.name}</span>
      {dish.tags?.map((t) => <small className="tag" key={t}>{t}</small>)}
      {warn.length > 0 && <small className="warn"><TriangleAlert size={14} aria-hidden />{warn.join(' ; ')}</small>}
    </li>
  )
}

export function DayMenu({ date }: { date: string }) {
  const { state } = useStore()
  const menu = state.menus.find((m) => m.date === date)
  return (
    <section className="day-menu">
      <h2>{cap(dayLong(date))}</h2>
      {menu ? <><p className="muted">Au menu du self</p><ul className="dishes">{menu.dishes.map((d) => <DishLine key={d.course} dish={d} />)}</ul></> : <p className="muted">Pas de service ce jour-là.</p>}
    </section>
  )
}
