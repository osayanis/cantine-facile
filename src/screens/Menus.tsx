import { ChevronLeft, ChevronRight, Heart, Pencil } from 'lucide-react'
import { useState } from 'react'
import { YEAR } from '../../shared/config.ts'
import { addDays, closureOn, mainOf, mondayOf } from '../../shared/rules.ts'
import type { Course, FamilyState, Menu } from '../../shared/types.ts'
import { DaySheet } from '../components/DayPanel.tsx'
import { Dishes } from '../components/Dishes.tsx'
import { PlateIcon, Tray } from '../components/Tray.tsx'
import { Avatar } from '../components/ui.tsx'
import { cap, dayMonth, weekLabel, weekdayName } from '../format.ts'
import { useFamily, useStore } from '../store.tsx'
import { MenuSheet } from './kitchen/MenuSheet.tsx'

/** Les menus de la semaine. Les familles y choisissent, la cuisine les écrit. */
export function Menus() {
  const { state } = useStore()
  const [week, setWeek] = useState(() => mondayOf(state.menus.find((m) => m.date >= state.now.date)?.date ?? YEAR.to))
  const [day, setDay] = useState<string | null>(null)
  const menus = state.menus.filter((m) => m.date >= week && m.date < addDays(week, 7))
  const kitchen = state.role === 'cuisine'
  return (
    <div className="page">
      <header className="row-head">
        <h1>Menus du {weekLabel(week)}</h1>
        <div className="steps">
          <button className="icon-btn" aria-label="Semaine précédente" disabled={week <= YEAR.from} onClick={() => setWeek(addDays(week, -7))}><ChevronLeft size={20} /></button>
          <button className="icon-btn" aria-label="Semaine suivante" disabled={addDays(week, 7) > YEAR.to} onClick={() => setWeek(addDays(week, 7))}><ChevronRight size={20} /></button>
        </div>
      </header>
      {menus.length ? <div className="menu-days">{menus.map((m) => <Day key={m.date} menu={m} onOpen={() => setDay(m.date)} />)}</div>
        : <div className="blank"><p>{closureOn(week)?.label ?? 'Pas de service'} : pas de cantine cette semaine.</p></div>}
      <p className="muted fine">{kitchen ? "Les menus d'exemple couvrent toute l'année. Les familles voient vos changements aussitôt." : "Touchez un plat pour voir ses allergènes. En cas d'allergie, la cuisine reste la référence."}</p>
      {kitchen ? <MenuSheet date={day} onClose={() => setDay(null)} /> : <DaySheet date={day} onClose={() => setDay(null)} />}
    </div>
  )
}

function Day({ menu, onOpen }: { menu: Menu; onOpen: () => void }) {
  const { state } = useStore()
  const [active, setActive] = useState<Course | null>(null)
  const today = menu.date === state.now.date
  const taste = state.tastes.find((t) => t.name === mainOf(menu, 'plat').name)
  const kitchen = state.role === 'cuisine'
  return (
    <article className={`${today ? 'is-today' : ''} ${menu.closed ? 'is-closed' : ''}`}>
      <h2>{cap(weekdayName(menu.date))}<small>{dayMonth(menu.date)}</small></h2>
      <Tray menu={menu} active={active} onPick={setActive} />
      {menu.closed ? <p className="note bad">Fermé : {menu.closed}</p> : menu.note && <p className="note">{menu.note}</p>}
      <Dishes menu={menu} both kids={kitchen ? [] : state.children} active={active} onPick={setActive} />
      <footer>
        {taste && taste.votes >= 5 && <p className="loved"><Heart size={16} aria-hidden />{Math.round(taste.loved * 100)} % des élèves ont adoré ce plat</p>}
        {kitchen ? menu.date >= state.now.date && <button className="btn small" onClick={onOpen}><Pencil size={16} aria-hidden />Modifier</button>
          : !menu.closed && <Kids menu={menu} onOpen={onOpen} />}
      </footer>
    </article>
  )
}

function Kids({ menu, onOpen }: { menu: Menu; onOpen: () => void }) {
  const { state, plan } = useFamily()
  return (
    <div className="menu-kids">
      {(state as FamilyState).children.map((c) => {
        const p = plan(c.id, menu.date)
        const name = p && mainOf(menu, p.dish).name
        return <button key={c.id} className={`chip ${p?.eats ? p.dish : ''}`} onClick={onOpen} aria-label={`${c.name} : ${p?.eats ? name : 'ne mange pas'}`}><Avatar id={c.id} size={32} />{p?.eats ? <PlateIcon name={name!} size={32} /> : <span className="muted">absent</span>}</button>
      })}
    </div>
  )
}
