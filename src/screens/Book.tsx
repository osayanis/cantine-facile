import { ChevronLeft, ChevronRight, CopyCheck } from 'lucide-react'
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { CLOSURES, DEADLINE_HOUR, MEALS, YEAR, mealById, type MealId } from '../../shared/config.ts'
import { addDays, addMonths, closureOn, isEditable, isServed, monthDays, nextServed, patternFor, weekday } from '../../shared/rules.ts'
import type { Change } from '../../shared/types.ts'
import { DayMenu } from '../components/DayMenu.tsx'
import { Review } from '../components/Review.tsx'
import { ChildTabs, MealIcon } from '../components/ui.tsx'
import { cap, dayLong, dayMonth, euro, monthName, monthYear, of } from '../format.ts'
import { useStore } from '../store.tsx'

const HEAD = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']

export function Book() {
  const { state, child, childId, planned, booked, draft, setDays, notify, justSaved } = useStore()
  const [focus, setFocus] = useState<string>(() => nextServed(state.now.date) ?? YEAR.to)
  const [month, setMonth] = useState(focus.slice(0, 7))
  const [meal, setMeal] = useState<MealId>('self')
  const [both, setBoth] = useState(false)
  const [way, setWay] = useState('')

  const others = state.children.filter((c) => c.id !== childId)
  const targets = both ? state.children : [child]
  const days = monthDays(month)
  const open = days.filter((d) => isEditable(d, state.now))
  const min = YEAR.from.slice(0, 7), max = YEAR.to.slice(0, 7)
  const move = (n: number) => { const m = addMonths(month, n); if (m >= min && m <= max) { setMonth(m); setWay(n > 0 ? 'fwd' : 'back') } }
  const paint = (dates: string[], value: MealId | null) => setDays(targets.flatMap((c) => dates.map((date): Change => ({ childId: c.id, date, meal: value }))))

  const tapDay = (d: string) => {
    if (stroke.current?.moved) return // fin d'un glissé, pas un appui
    setFocus(d)
    if (!isEditable(d, state.now)) return
    navigator.vibrate?.(8)
    paint([d], planned(childId, d) === meal ? null : meal)
  }

  // Glisser sur plusieurs jours : le premier décide si l'on ajoute ou si l'on enlève.
  const stroke = useRef<{ start: string; value: MealId | null; seen: Set<string>; x: number; y: number; moved: boolean } | null>(null)
  const dayAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-open]')?.dataset.open
  const strokeStart = (e: PointerEvent) => {
    stroke.current = null
    const d = e.isPrimary && e.button === 0 ? dayAt(e.clientX, e.clientY) : undefined
    if (d) stroke.current = { start: d, value: planned(childId, d) === meal ? null : meal, seen: new Set(), x: e.clientX, y: e.clientY, moved: false }
  }
  const strokeMove = (e: PointerEvent) => {
    const s = stroke.current
    if (!s || e.buttons !== 1) return
    const hit: string[] = []
    const steps = Math.max(1, Math.ceil(Math.hypot(e.clientX - s.x, e.clientY - s.y) / 14))
    for (let i = 1; i <= steps; i++) {
      const d = dayAt(s.x + ((e.clientX - s.x) * i) / steps, s.y + ((e.clientY - s.y) * i) / steps)
      if (d && !s.seen.has(d) && (d !== s.start || s.moved)) { s.seen.add(d); hit.push(d) }
    }
    s.x = e.clientX
    s.y = e.clientY
    if (!hit.length) return
    if (!s.moved) { s.moved = true; s.seen.add(s.start); hit.unshift(s.start) }
    // En ajoutant, on ne remplace pas un autre type de repas ; en enlevant, on ne touche qu'au type choisi.
    const dates = hit.filter((d) => d === s.start || (s.value ? !planned(childId, d) : planned(childId, d) === meal))
    if (dates.length) { navigator.vibrate?.(8); paint(dates, s.value); setFocus(dates.at(-1)!) }
  }
  const arrows = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    const from = (e.target as HTMLElement).dataset.day
    if (!step || !from) return
    e.preventDefault()
    for (let d = addDays(from, step); d.startsWith(month); d = addDays(d, step)) {
      const el = e.currentTarget.querySelector<HTMLElement>(`[data-day="${d}"]`)
      if (el) return el.focus()
    }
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

        <section className="cal" aria-label="Calendrier">
          <header className="row-head">
            <h2 aria-live="polite">{cap(monthYear(month))}</h2>
            <div className="steps">
              <button className="icon-btn" aria-label="Mois précédent" disabled={month <= min} onClick={() => move(-1)}><ChevronLeft size={22} /></button>
              <button className="icon-btn" aria-label="Mois suivant" disabled={month >= max} onClick={() => move(1)}><ChevronRight size={22} /></button>
            </div>
          </header>
          <div key={month} className={`grid ${way} ${justSaved ? 'wave' : ''}`} onPointerDown={strokeStart} onPointerMove={strokeMove} onKeyDown={arrows}>
            {HEAD.map((h, i) => {
              const usable = open.some((d) => weekday(d) === i + 1)
              return usable
                ? <button key={h} className="col-head" onClick={() => tapColumn(i + 1)} aria-label={`Tous les ${h}s ${/^[ao]/.test(monthName(month)) ? "d'" : 'de '}${monthName(month)}`}>{h.slice(0, 3)}</button>
                : <span key={h} className="col-head off" aria-hidden>{h.slice(0, 3)}</span>
            })}
            {days.map((d, i) => {
              const style = { '--n': i, ...(i === 0 && { gridColumnStart: weekday(d) }) } as CSSProperties
              const n = Number(d.slice(8))
              const today = d === state.now.date
              if (!isServed(d)) return <span key={d} style={style} className={`day off ${today ? 'today' : ''}`} title={closureOn(d)?.label}><span>{n}</span></span>
              const was = booked(childId, d), will = planned(childId, d)
              const pending = draft(childId, d) !== undefined
              const show = will ?? was
              const status = pending ? (will ? `${mealById(will)!.short}, à valider` : 'annulation à valider') : will ? `${mealById(will)!.short} réservé` : 'aucun repas'
              return (
                <button key={d} style={style} data-day={d} data-open={isEditable(d, state.now) ? d : undefined} onClick={() => tapDay(d)} aria-pressed={!!will} aria-label={`${dayLong(d)}, ${status}`}
                  className={`day ${show ?? ''} ${pending ? 'pending' : ''} ${pending && !will ? 'removing' : ''} ${isEditable(d, state.now) ? '' : 'locked'} ${d === focus ? 'focus' : ''} ${today ? 'today' : ''}`}>
                  <span>{n}</span>
                  {show && <MealIcon key={`${show}${pending}`} meal={show} size={17} />}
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
          <p className="muted fine">Glissez sur plusieurs jours pour les remplir d'un trait, ou touchez « lun », « mar », « jeu », « ven » pour toute la colonne. Modifiable jusqu'à la veille, {DEADLINE_HOUR}{'\u00a0'}h.</p>
        </div>
      </div>
      <aside className="book-side">
        <div className="desk-review"><Review /></div>
        <DayMenu date={focus} />
      </aside>
    </div>
  )
}
