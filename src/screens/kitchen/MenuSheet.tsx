import { useMemo, useState } from 'react'
import { ALLERGENS } from '../../../shared/config.ts'
import type { Course, Dish, Menu, Tag } from '../../../shared/types.ts'
import { Tray } from '../../components/Tray.tsx'
import { Fault, Sheet, useAction } from '../../components/ui.tsx'
import { cap, dayLong, plural } from '../../format.ts'
import { useKitchen } from '../../store.tsx'

export function MenuSheet({ date, onClose }: { date: string | null; onClose: () => void }) {
  const { state } = useKitchen()
  const menu = state.menus.find((m) => m.date === date)
  return <Sheet wide open={!!menu} onClose={onClose} label="Modifier le menu">{menu && <Form menu={menu} onClose={onClose} />}</Sheet>
}

function Form({ menu, onClose }: { menu: Menu; onClose: () => void }) {
  const { state, send, notify } = useKitchen()
  const [draft, setDraft] = useState(menu)
  const { busy, error, run } = useAction()
  // Un plat déjà cuisiné revient avec ses allergènes et ses étiquettes.
  const known = useMemo(() => new Map(state.menus.flatMap((m) => [...m.dishes, { ...m.alt, course: 'Autre' }]).map((d) => [`${d.course}|${d.name.toLowerCase()}`, d])), [state.menus])
  const set = (key: Course | 'Autre', patch: Partial<Dish>) => setDraft((m) => {
    const hit = patch.name !== undefined && known.get(`${key}|${patch.name.toLowerCase()}`)
    const more = hit ? { allergens: hit.allergens, tags: hit.tags } : {}
    return key === 'Autre' ? { ...m, alt: { ...m.alt, ...patch, ...more } } : { ...m, dishes: m.dishes.map((d) => (d.course === key ? { ...d, ...patch, ...more } : d)) }
  })
  const rows: { key: Course | 'Autre'; label: string; dish: Dish }[] = draft.dishes.flatMap((dish) => [
    { key: dish.course, label: dish.course === 'Plat' ? 'Plat du jour' : dish.course, dish },
    ...(dish.course === 'Plat' ? [{ key: 'Autre' as const, label: 'Autre plat, végétarien', dish: draft.alt }] : []),
  ])
  return (
    <form className="day-sheet" onSubmit={(e) => { e.preventDefault(); run(async () => { await send(`/kitchen/menus/${menu.date}`, draft, 'PUT'); notify(`Menu enregistré pour ${dayLong(menu.date)}.`); onClose() }) }}>
      <div className="day-scroll menu-form">
        <div className="menu-look">
          <h2>{cap(dayLong(menu.date))}</h2>
          <Tray menu={draft} />
          <label className="field">Un mot aux familles<input maxLength={140} value={draft.note ?? ''} placeholder="Facultatif" onChange={(e) => setDraft({ ...draft, note: e.target.value || null })} /></label>
          <label className="switch"><input type="checkbox" role="switch" checked={draft.closed !== null} onChange={(e) => setDraft({ ...draft, closed: e.target.checked ? '' : null })} />Cantine fermée ce jour-là</label>
          {draft.closed !== null && <label className="field">Raison, visible par les familles<input required maxLength={140} value={draft.closed} onChange={(e) => setDraft({ ...draft, closed: e.target.value })} /></label>}
        </div>
        <div className="menu-rows">
          {rows.map(({ key, label, dish }) => (
            <fieldset key={key}>
              <label className="field">{label}<input required maxLength={70} list={`plats-${key}`} value={dish.name} onChange={(e) => set(key, { name: e.target.value })} /></label>
              <datalist id={`plats-${key}`}>{[...known].filter(([k]) => k.startsWith(key + '|')).map(([k, d]) => <option key={k} value={d.name} />)}</datalist>
              <details>
                <summary>{dish.allergens.length ? `${plural(dish.allergens.length, 'allergène')} : ${dish.allergens.join(', ')}` : 'Aucun allergène'}</summary>
                <div className="opts tiny">
                  {ALLERGENS.map((a) => <label key={a} className={`opt ${dish.allergens.includes(a) ? 'alert' : ''}`}><input type="checkbox" checked={dish.allergens.includes(a)} onChange={() => set(key, { allergens: dish.allergens.includes(a) ? dish.allergens.filter((x) => x !== a) : [...dish.allergens, a] })} />{a}</label>)}
                </div>
                <div className="opts tiny">
                  {(key === 'Autre' ? ['bio', 'local'] : ['bio', 'local', 'végé', 'porc'] as Tag[]).map((t) => <label key={t} className={`opt ${dish.tags.includes(t as Tag) ? 'on' : ''}`}><input type="checkbox" checked={dish.tags.includes(t as Tag)} onChange={() => set(key, { tags: dish.tags.includes(t as Tag) ? dish.tags.filter((x) => x !== t) : [...dish.tags, t as Tag] })} />{t}</label>)}
                </div>
              </details>
            </fieldset>
          ))}
        </div>
      </div>
      <div className="sheet-foot">
        {error && <Fault text={error} />}
        <button className="btn primary" disabled={busy}>Enregistrer le menu</button>
      </div>
    </form>
  )
}
