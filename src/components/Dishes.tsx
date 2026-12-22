import { TriangleAlert } from 'lucide-react'
import type { DishId } from '../../shared/config.ts'
import { servedDishes } from '../../shared/rules.ts'
import { low } from '../format.ts'
import type { Child, Course, Menu } from '../../shared/types.ts'

/** Liste des plats, reliée au dessin du plateau : toucher l'un montre l'autre. */
export function Dishes({ menu, dish = 'plat', kids = [], active, onPick, both }: { menu: Menu; dish?: DishId; kids?: Child[]; active: Course | null; onPick: (c: Course | null) => void; both?: boolean }) {
  return (
    <ul className="dishes">
      {servedDishes(menu, dish).map((d) => {
        const warn = kids.flatMap((c) => {
          const hits = d.allergens.filter((a) => c.allergens.includes(a))
          return hits.length ? [`${c.name} : ${hits.join(', ')}`] : []
        })
        return (
          <li key={d.course} className={active === d.course ? 'on' : ''}>
            <button aria-expanded={active === d.course} onClick={() => onPick(active === d.course ? null : d.course)}>
              <span>{d.name}</span>
              {d.tags.filter((t) => t !== 'porc').map((t) => <small className="tag" key={t}>{t}</small>)}
              {both && d.course === 'Plat' && <span className="or">ou {low(menu.alt.name)} <small className="tag">végé</small></span>}
              {warn.length > 0 && <small className="warn"><TriangleAlert size={14} aria-hidden />{warn.join(' ; ')}</small>}
              {active === d.course && <small className="contains">{d.allergens.length ? `Contient : ${d.allergens.join(', ')}` : 'Aucun allergène déclaré'}{d.tags.includes('porc') ? '. À base de porc' : ''}</small>}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
