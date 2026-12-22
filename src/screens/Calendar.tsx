import { ChevronLeft, ChevronRight, Luggage, RotateCcw } from 'lucide-react'
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { CLOSURES, PRICE, SERVED_WEEKDAYS, YEAR } from '../../shared/config.ts'
import { addDays, addMonths, isCancellable, isEditable, mainOf, monthDays, servedBetween, weekday } from '../../shared/rules.ts'
import { DayPanel } from '../components/DayPanel.tsx'
import { PlateIcon } from '../components/Tray.tsx'
import { ChildTabs, Fault } from '../components/ui.tsx'
import { cap, dayLong, dayMonth, euro, monthYear, plural } from '../format.ts'
import { useFamily } from '../store.tsx'

const HEAD = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']

export function Calendar() {
  const { state, child, childId, plan, change, send, notify } = useFamily()
  const { now } = state
  const menus = new Map(state.menus.map((m) => [m.date, m]))
  const [focus, setFocus] = useState<string>(() => state.menus.find((m) => m.date >= now.date && !m.closed)?.date ?? YEAR.to)
  const [month, setMonth] = useState(focus.slice(0, 7))
  const [way, setWay] = useState('')
  const [preview, setPreview] = useState<{ days: Set<string>; eats: boolean } | null>(null)
  const stroke = useRef<{ start: string; eats: boolean } | null>(null)
  const dragged = useRef(false)

  const days = monthDays(month)
  const min = YEAR.from.slice(0, 7), max = YEAR.to.slice(0, 7)
  const move = (n: number) => { const m = addMonths(month, n); if (m >= min && m <= max) { setMonth(m); setWay(n > 0 ? 'fwd' : 'back') } }
  const isOpen = (d: string) => !!menus.get(d) && !menus.get(d)!.closed
  const canSet = (d: string, eats: boolean) => isOpen(d) && (isEditable(d, now) || (!eats && isCancellable(d, now)))
  const eatsOn = (d: string) => (preview?.days.has(d) ? preview.eats : !!plan(childId, d)?.eats)
  const eaten = days.filter((d) => isOpen(d) && eatsOn(d)).length

  const setDays = (list: string[], eats: boolean) => {
    const changed = list.filter((d) => canSet(d, eats) && plan(childId, d)!.eats !== eats)
    if (changed.length) change(changed.map((date) => ({ childId, date, eats })), changed.length === 1 ? `${child.name} ${eats ? 'mange' : 'ne mange pas'} ${dayLong(changed[0])}.` : `${child.name} : ${changed.length} repas ${eats ? 'ajoutés' : 'retirés'}.`)
    return changed.length
  }
  const tap = (d: string) => {
    if (dragged.current) { dragged.current = false; return } // fin d'un glissé, pas un appui
    // Sur ordinateur comme sur téléphone, un premier appui sur un jour verrouillé montre juste son menu.
    setFocus(d)
    setDays([d], !plan(childId, d)?.eats)
  }

  // ---------- Glisser pour remplir ----------
  const dayAt = (e: PointerEvent) => document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('button[data-day]')?.dataset.day
  const down = (e: PointerEvent) => {
    dragged.current = false
    const d = dayAt(e)
    if (d && e.button === 0) stroke.current = { start: d, eats: !plan(childId, d)?.eats }
  }
  const drag = (e: PointerEvent) => {
    const s = stroke.current, d = s && dayAt(e)
    if (!s || !d || (d === s.start && !dragged.current)) return
    dragged.current = true
    const [a, b] = d < s.start ? [d, s.start] : [s.start, d]
    setPreview({ eats: s.eats, days: new Set(servedBetween(a, b).filter((x) => canSet(x, s.eats))) })
  }
  const up = () => {
    if (preview) setDays([...preview.days], preview.eats)
    stroke.current = null
    setPreview(null)
    // Si aucun clic ne suit (relâché ailleurs), le prochain appui doit compter.
    setTimeout(() => { dragged.current = false })
  }
  const cancel = () => { stroke.current = null; dragged.current = false; setPreview(null) }

  const keys = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    const from = (e.target as HTMLElement).dataset.day
    if (!step || !from) return
    e.preventDefault()
    for (let d = addDays(from, step); d.startsWith(month); d = addDays(d, step)) {
      const el = e.currentTarget.querySelector<HTMLElement>(`button[data-day="${d}"]`)
      if (el) return el.focus()
    }
  }

  const setHabit = (d: number) => {
    const on = child.days.includes(d)
    const next = on ? child.days.filter((x) => x !== d) : [...child.days, d]
    const save = (list: number[]) => send(`/children/${childId}`, { days: list }, 'PATCH')
    save(next).then(() => notify(`${child.name} ${on ? 'ne mange plus' : 'mange'} le ${HEAD[d - 1]}, jusqu'à la fin de l'année.`, () => save(child.days).catch((e) => notify(e.message)))).catch((e) => notify(e.message))
  }
  const odd = days.filter((d) => isOpen(d) && isEditable(d, now) && plan(childId, d)!.eats !== child.days.includes(weekday(d)))
  const closed = [...CLOSURES.filter((c) => c.to >= days[0] && c.from <= days.at(-1)!).map((c) => `${c.label} : ${c.from === c.to ? dayMonth(c.from) : `du ${dayMonth(c.from)} au ${dayMonth(c.to)}`}`),
    ...days.filter((d) => menus.get(d)?.closed).map((d) => `Fermé le ${dayMonth(d)} : ${menus.get(d)!.closed}`)]

  return (
    <div className="page book">
      <div className="book-main">
        <ChildTabs />
        <header className="row-head">
          <div><h1 className="h2">{cap(monthYear(month))}</h1><p className="muted num">{eaten ? `${plural(eaten, 'repas', 'repas')}, ${euro(eaten * PRICE)}` : 'Aucun repas'}</p></div>
          <div className="steps">
            <button className="icon-btn" aria-label="Mois précédent" disabled={month <= min} onClick={() => move(-1)}><ChevronLeft size={20} /></button>
            <button className="icon-btn" aria-label="Mois suivant" disabled={month >= max} onClick={() => move(1)}><ChevronRight size={20} /></button>
          </div>
        </header>
        <div className="cal">
          <div className="grid habits" role="group" aria-label={`Jours habituels de ${child.name}`}>
            {HEAD.map((h, i) => SERVED_WEEKDAYS.includes(i + 1)
              ? <button key={h} className="col-head" aria-pressed={child.days.includes(i + 1)} aria-label={`${child.name} mange le ${h} d'habitude`} onClick={() => setHabit(i + 1)}>{h.slice(0, 3)}</button>
              : <span key={h} className="col-head off" aria-hidden>{h.slice(0, 3)}</span>)}
          </div>
          <div key={month} className={`grid ${way}`} onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={cancel} onPointerLeave={(e) => e.pointerType === 'mouse' && stroke.current && up()} onKeyDown={keys}>
            {days.map((d) => {
              const style = { gridColumn: weekday(d) }, menu = menus.get(d)
              if (!menu || menu.closed) return <span key={d} className={`day off ${d === now.date ? 'today' : ''}`} style={style}><span>{Number(d.slice(8))}</span></span>
              const eats = eatsOn(d), name = mainOf(menu, plan(childId, d)!.dish).name
              return (
                <button key={d} data-day={d} style={style} tabIndex={d === focus || (!focus.startsWith(month) && d === days.find(isOpen)) ? 0 : -1} aria-pressed={eats}
                  aria-label={`${dayLong(d)} : ${eats ? name : 'ne mange pas'}`} onFocus={(e) => e.target.matches(':focus-visible') && setFocus(d)} onClick={() => tap(d)}
                  className={`day ${eats ? plan(childId, d)!.dish : ''} ${isCancellable(d, now) ? '' : 'locked'} ${d === focus ? 'focus' : ''} ${d === now.date ? 'today' : ''}`}>
                  <span>{Number(d.slice(8))}</span>{eats && <PlateIcon name={name} size={30} />}
                </button>
              )
            })}
          </div>
        </div>
        {closed.map((c) => <p className="muted" key={c}>{c}</p>)}
        <p className="muted fine">Touchez un jour pour l'ajouter ou le retirer, ou glissez sur plusieurs. Touchez le nom d'un jour, en haut, pour changer l'habitude de toute l'année.</p>
        <div className="quick">
          {odd.length > 0 && <button className="btn" onClick={() => change(odd.map((date) => ({ childId, date, eats: child.days.includes(weekday(date)) })), `${child.name} : retour aux habitudes.`)}><RotateCcw size={18} aria-hidden />Revenir aux habitudes ({plural(odd.length, 'exception')})</button>}
          <Absence key={childId} onRemove={(from, to) => setDays(servedBetween(from, to), false)} />
        </div>
      </div>
      <aside className="book-side"><DayPanel date={focus} only={childId} /></aside>
    </div>
  )
}

/** Voyage, maladie : retirer les repas entre deux dates. */
function Absence({ onRemove }: { onRemove: (from: string, to: string) => number }) {
  const { state, child } = useFamily()
  const [from, setFrom] = useState(''), [to, setTo] = useState(''), [error, setError] = useState('')
  return (
    <details className="fold">
      <summary><Luggage size={19} aria-hidden />Absence de plusieurs jours</summary>
      <form onSubmit={(e) => { e.preventDefault(); setError(to < from ? 'La date de fin est avant la date de début.' : onRemove(from, to) ? '' : `${child.name} n'a aucun repas à retirer sur ces dates.`) }}>
        <div className="pair">
          <label className="field">Du<input type="date" required min={state.now.date} max={YEAR.to} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="field">Au<input type="date" required min={from || state.now.date} max={YEAR.to} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
        {error && <Fault text={error} />}
        <button className="btn">Retirer les repas de {child.name}</button>
      </form>
    </details>
  )
}
