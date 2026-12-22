import { useState } from 'react'
import { CANCEL_HOUR, DEADLINE_HOUR, HUNGERS } from '../../shared/config.ts'
import { addDays, autoDish, isCancellable, isEditable, isServed, mainOf, toAvoid } from '../../shared/rules.ts'
import type { Child, Course, Menu } from '../../shared/types.ts'
import { cap, dayLong, low } from '../format.ts'
import { useFamily } from '../store.tsx'
import { Dishes } from './Dishes.tsx'
import { Rate } from './Rate.tsx'
import { PlateIcon, Tray } from './Tray.tsx'
import { Avatar, Options, Sheet } from './ui.tsx'

/** Tout ce qu'on peut savoir et changer pour un jour. */
export function DayPanel({ date, only }: { date: string; only?: number }) {
  const { state, plan } = useFamily()
  const [active, setActive] = useState<Course | null>(null)
  const kids = state.children.filter((c) => only === undefined || c.id === only)
  const eaters = kids.filter((c) => plan(c.id, date)?.eats)
  const [look, setLook] = useState<number | null>(null)
  const menu = state.menus.find((m) => m.date === date)
  if (!menu || !isServed(date)) return <section className="day-panel"><h2>{cap(dayLong(date))}</h2><p className="muted">Pas de service ce jour-là.</p></section>
  if (menu.closed) return <section className="day-panel"><h2>{cap(dayLong(date))}</h2><p className="muted">Cantine fermée : {menu.closed}. Ce jour n'est pas facturé.</p></section>

  const shown = eaters.find((c) => c.id === look) ?? eaters[0]
  const p = shown && plan(shown.id, date)
  const editable = isEditable(date, state.now), cancellable = isCancellable(date, state.now)
  return (
    <section className="day-panel">
      <header>
        <h2>{cap(dayLong(date))}</h2>
        <p className="muted">{editable ? `Modifiable jusqu'au ${dayLong(addDays(date, -1))}, ${DEADLINE_HOUR} h` : cancellable ? `Annulable jusqu'à ${CANCEL_HOUR} h le matin même` : 'Ce repas ne se modifie plus.'}</p>
      </header>
      <Tray key={date} menu={menu} dish={p?.dish} hunger={p?.hunger} active={active} onPick={setActive} />
      {menu.note && <p className="note">{menu.note}</p>}
      {kids.map((c) => <Kid key={c.id} child={c} date={date} menu={menu} editable={editable} cancellable={cancellable} onTouch={() => setLook(c.id)} />)}
      <Dishes menu={menu} dish={p?.dish} kids={eaters} active={active} onPick={setActive} />
    </section>
  )
}

function Kid({ child: c, date, menu, editable, cancellable, onTouch }: { child: Child; date: string; menu: Menu; editable: boolean; cancellable: boolean; onTouch: () => void }) {
  const { state, plan, change } = useFamily()
  const p = plan(c.id, date)!
  const auto = autoDish(c, menu)
  const avoid = p.eats ? toAvoid(c, menu, p.dish) : []
  const day = dayLong(date)
  // Après l'heure limite, on peut encore annuler, pas ajouter.
  const canToggle = editable || (cancellable && p.eats)
  return (
    <div className="kid" onPointerDown={onTouch} onFocus={onTouch}>
      <label className="switch kid-head">
        <Avatar id={c.id} size={40} />
        <span className="grow">{c.name}<small>{p.eats ? 'Mange à la cantine' : date < state.now.date ? "N'a pas mangé à la cantine" : 'Ne mange pas à la cantine'}</small></span>
        <input type="checkbox" role="switch" checked={p.eats} disabled={!canToggle} aria-label={`${c.name} mange à la cantine`}
          onChange={() => change([{ childId: c.id, date, eats: !p.eats }], p.eats ? `${c.name} ne mange pas ${day}.` : `${c.name} mange ${day}.`)} />
      </label>
      {p.eats && editable && (
        <>
          <Options name={`Plat pour ${c.name}`} className="two" value={p.dish}
            onChange={(dish) => change([{ childId: c.id, date, dish }], `${c.name} : ${low(mainOf(menu, dish).name)}.`)}
            options={(['plat', 'vege'] as const).map((id) => ({ id, className: id, label: <><PlateIcon name={mainOf(menu, id).name} size={52} /><span>{mainOf(menu, id).name}</span></> }))} />
          {auto.why && p.dish === 'vege' && <p className="why">Choisi d'office : {auto.why}.</p>}
          <Options name={`Appétit pour ${c.name}`} className="three" value={p.hunger}
            onChange={(hunger) => change([{ childId: c.id, date, hunger }], `${c.name} : ${HUNGERS[hunger - 1].label.toLowerCase()}.`)}
            options={HUNGERS.map((h) => ({ id: h.id, label: h.label }))} />
        </>
      )}
      {p.eats && !editable && <p className="why">{mainOf(menu, p.dish).name}, {HUNGERS[p.hunger - 1].label.toLowerCase()}</p>}
      {avoid.length > 0 && <p className="fault">Attention : {avoid.map((d) => low(d.name)).join(', ')}. La cuisine le voit sur sa feuille de service.</p>}
      {p.eats && !cancellable && <Rate child={c} date={date} />}
    </div>
  )
}

export function DaySheet({ date, onClose }: { date: string | null; onClose: () => void }) {
  return (
    <Sheet open={!!date} onClose={onClose} label={date ? cap(dayLong(date)) : 'Jour'}>
      {date && <div className="day-sheet"><div className="day-scroll"><DayPanel date={date} /></div><button className="btn primary" onClick={onClose}>C'est bon</button></div>}
    </Sheet>
  )
}
