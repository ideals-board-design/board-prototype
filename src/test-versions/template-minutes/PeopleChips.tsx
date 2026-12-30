/* Attendees you can move around inside the minutes.
   Names in Present / In attendance / Apologies are atoms, like Plate's
   mention nodes: an inline, non-editable chip inside the editable document.
   Three ways to move one, following Plate's patterns:
     · drag the chip to another line — a drop caret shows where it lands
       (Plate DnD: drag handle + drop line);
     · click the chip → "Move to …" menu (Plate context / block menu);
     · keyboard: Alt+↑ / Alt+↓ moves it to the line above / below,
       Delete removes it.
   "+" at the end of a line adds a person from the meeting's list or a new
   name (Plate mention combobox).
   State lives in a tiny external store so only the chip lines re-render —
   the contentEditable text around them is never touched. */

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type DragEvent, type KeyboardEvent, type ReactNode } from 'react'
import { actions } from '../../icons/actions'
import { arrows } from '../../icons/arrows'
import { users } from '../../icons/users'
import { Checkbox } from '../../components/Checkbox/Checkbox'
import { Chip } from '../../components/Chip/Chip'
import { Avatar } from '../../components/Avatar/Avatar'
import { fieldLabel, type FieldKey } from './templateData'
import styles from './PeopleChips.module.css'

export const PEOPLE_KEYS = ['present', 'inAttendance', 'apologies'] as const
export type PeopleKey = typeof PEOPLE_KEYS[number]
export const isPeopleKey = (k: FieldKey): k is PeopleKey => (PEOPLE_KEYS as readonly string[]).includes(k)

type Groups = Record<PeopleKey, string[]>

const svg = (set: { name: string; svg: string }[], name: string) => set.find(i => i.name === name)!.svg
const ICON = {
  move:   svg(arrows, 'arrow-right'),
  remove: svg(users, 'user-muliply'),
  add:    svg(users, 'user-plus'),
  plus:   svg(actions, 'plus'),
}
const Icon = ({ html }: { html: string }) => <span className={styles.icon} aria-hidden dangerouslySetInnerHTML={{ __html: html }} />

/* ------------------------------------------------------------------ store */

function createStore(initial: Groups, directory: string[]) {
  let groups = initial
  const listeners = new Set<() => void>()
  const set = (next: Groups) => { groups = next; listeners.forEach(l => l()) }
  const without = (g: Groups, name: string): Groups =>
    Object.fromEntries(PEOPLE_KEYS.map(k => [k, g[k].filter(n => n !== name)])) as Groups
  return {
    directory,
    get: () => groups,
    subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } },
    /* a name is in one line only, so moving = remove everywhere + insert */
    move(name: string, to: PeopleKey, index?: number) {
      const next = without(groups, name)
      const list = [...next[to]]
      list.splice(index ?? list.length, 0, name)
      set({ ...next, [to]: list })
    },
    remove(name: string) { set(without(groups, name)) },
    where: (name: string) => PEOPLE_KEYS.find(k => groups[k].includes(name)),
  }
}
type Store = ReturnType<typeof createStore>

const split = (v: string) => v.split(',').map(s => s.trim()).filter(s => s && s !== '—' && s !== 'N/A')

const PeopleContext = createContext<Store | null>(null)

/* Wrap the document once; values seed the three lines. `others` are extra
   names (chair, secretary…) offered when adding a person. */
export function PeopleProvider({ values, others = [], children }: { values: Record<PeopleKey, string>; others?: string[]; children: ReactNode }) {
  const [store] = useState(() => {
    const groups = Object.fromEntries(PEOPLE_KEYS.map(k => [k, split(values[k] ?? '')])) as Groups
    const directory = [...new Set([...PEOPLE_KEYS.flatMap(k => groups[k]), ...others.flatMap(split)])]
    return createStore(groups, directory)
  })
  return <PeopleContext.Provider value={store}>{children}</PeopleContext.Provider>
}

export const usePeopleStore = () => useContext(PeopleContext)

/* ------------------------------------------------------------- one line */

const DRAG_TYPE = 'application/x-minutes-person'
let dragging: string | null = null   // dataTransfer can't be read on dragover

export function PeopleLine({ field, readOnly }: { field: PeopleKey; readOnly?: boolean }) {
  const store = useContext(PeopleContext)!
  const groups = useSyncExternalStore(store.subscribe, store.get)
  const names = groups[field]
  const [dropAt, setDropAt] = useState<number | null>(null)
  const [menu, setMenu] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [lifted, setLifted] = useState<string | null>(null)
  const lineRef = useRef<HTMLSpanElement>(null)

  /* where in the line the pointer is: before the first chip whose middle is to its right */
  const indexAt = (e: DragEvent) => {
    const chips = Array.from(lineRef.current?.querySelectorAll<HTMLElement>('[data-chip]') ?? [])
    const i = chips.findIndex(c => {
      const r = c.getBoundingClientRect()
      return e.clientY < r.top ? true : e.clientY <= r.bottom && e.clientX < r.left + r.width / 2
    })
    return i < 0 ? chips.length : i
  }
  const onDragOver = (e: DragEvent) => {
    if (!dragging) return
    e.preventDefault(); e.dataTransfer.dropEffect = 'move'
    setDropAt(indexAt(e))
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    const name = dragging ?? e.dataTransfer.getData(DRAG_TYPE)
    if (name) {
      let i = indexAt(e)
      const from = names.indexOf(name)
      if (from > -1 && from < i) i--   // the chip leaves its old place first
      store.move(name, field, i)
    }
    dragging = null; setDropAt(null)
  }

  /* shared / approved minutes: plain text, nothing to move */
  if (readOnly) return <span>{names.length ? names.join(', ') : '—'}</span>

  const onChipKey = (e: KeyboardEvent, name: string) => {
    const at = PEOPLE_KEYS.indexOf(field)
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault()
      const to = PEOPLE_KEYS[at + (e.key === 'ArrowUp' ? -1 : 1)]
      if (to) { store.move(name, to); focusChip(name) }
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault(); store.remove(name)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault(); setMenu(m => (m === name ? null : name))
    } else if (e.key === 'Escape') setMenu(null)
  }

  return (
    <span
      ref={lineRef}
      className={styles.line}
      contentEditable={false}
      data-people={field}
      onDragOver={onDragOver}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropAt(null) }}
      onDrop={onDrop}
    >
      {names.length === 0 && (
        <span className={styles.empty}>{dropAt !== null ? 'Drop here' : '—'}</span>
      )}
      {names.map((name, i) => (
        <span key={name} className={styles.slot}>
          {dropAt === i && <span className={styles.caret} aria-hidden />}
          <span className={styles.chipWrap}>
            <button
              type="button"
              data-chip={name}
              className={`${styles.chip} ${lifted === name ? styles.chipDragging : ''}`}
              draggable
              aria-haspopup="menu"
              aria-expanded={menu === name}
              aria-label={`${name}, ${fieldLabel(field)}. Alt+Up or Alt+Down to move, Delete to remove`}
              onDragStart={e => { dragging = name; setLifted(name); setMenu(null); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData(DRAG_TYPE, name); e.dataTransfer.setData('text/plain', name) }}
              onDragEnd={() => { dragging = null; setLifted(null); setDropAt(null) }}
              onClick={() => setMenu(m => (m === name ? null : name))}
              onKeyDown={e => onChipKey(e, name)}
            >
              {/* DS Chip · type=With avatar (Design system 23764-133279) */}
              <Chip label={name} draggable avatar={<Avatar size="s" type="user" variant="letters" color="contrast" initials={initials(name)} />} />
            </button>
            {menu === name && <ChipMenu name={name} field={field} onClose={() => setMenu(null)} />}
          </span>
        </span>
      ))}
      {dropAt === names.length && names.length > 0 && <span className={styles.caret} aria-hidden />}
      <span className={styles.addWrap}>
        <button type="button" className={styles.add} aria-label={`Add a person to ${fieldLabel(field)}`} onClick={() => setAdding(a => !a)}>
          <Icon html={ICON.plus} />
        </button>
        {adding && <AddPerson field={field} onClose={() => setAdding(false)} />}
      </span>
    </span>
  )
}

const initials = (name: string) => name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()

const focusChip = (name: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-chip="${CSS.escape(name)}"]`)?.focus())

/* close on outside mousedown / Escape */
function useDismiss(onClose: () => void) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.parentElement?.contains(e.target as Node)) onClose() }
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key) }
  }, [onClose])
  return ref
}

function ChipMenu({ name, field, onClose }: { name: string; field: PeopleKey; onClose: () => void }) {
  const store = useContext(PeopleContext)!
  const ref = useDismiss(onClose)
  const act = (fn: () => void) => { fn(); onClose() }
  return (
    <span ref={ref} className={styles.menu} role="menu" aria-label={`Move ${name}`}>
      <span className={styles.menuLabel}>Move to</span>
      {PEOPLE_KEYS.filter(k => k !== field).map(k => (
        <button key={k} type="button" role="menuitem" className={styles.menuItem} onClick={() => act(() => { store.move(name, k); focusChip(name) })}>
          <Icon html={ICON.move} />{fieldLabel(k)}
        </button>
      ))}
      <span className={styles.menuDivider} />
      <button type="button" role="menuitem" className={`${styles.menuItem} ${styles.menuDanger}`} onClick={() => act(() => store.remove(name))}>
        <Icon html={ICON.remove} />Remove from minutes
      </button>
    </span>
  )
}

function AddPerson({ field, onClose }: { field: PeopleKey; onClose: () => void }) {
  const store = useContext(PeopleContext)!
  const groups = useSyncExternalStore(store.subscribe, store.get)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const ref = useDismiss(onClose)
  const query = q.trim().toLowerCase()
  /* whole directory; the checkbox says “is in THIS field” */
  const options = store.directory.filter(n => n.toLowerCase().includes(query))
  const isNew = query.length > 1 && !store.directory.some(n => n.toLowerCase() === query)
  type Item = { name: string; checked: boolean; hint?: PeopleKey; isNew?: boolean }
  const items: Item[] = [
    ...options.map(n => {
      const checked = groups[field].includes(n)
      const where = store.where(n)
      return { name: n, checked, hint: checked ? undefined : where }
    }),
    ...(isNew ? [{ name: q.trim(), checked: false, isNew: true }] : []),
  ]
  /* multi-select: each toggle applies at once, the list stays open */
  const toggle = (it: Item) => {
    if (it.isNew) {
      store.directory.push(it.name)
      store.move(it.name, field)
      setQ(''); setActive(0)
    } else if (it.checked) store.remove(it.name)
    else store.move(it.name, field)
  }
  /* spans, not divs: menus sit inside a document paragraph */
  return (
    <span ref={ref} className={`${styles.menu} ${styles.combo}`}>
      <input
        autoFocus
        className={styles.comboInput}
        placeholder="Search or type a name"
        aria-label={`Add a person to ${fieldLabel(field)}`}
        value={q}
        onChange={e => { setQ(e.target.value); setActive(0) }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(items.length - 1, a + 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)) }
          if (e.key === 'Enter' && items[active]) { e.preventDefault(); toggle(items[active]) }
        }}
      />
      <span role="listbox" aria-multiselectable="true" className={styles.comboList}>
        {items.length === 0 && <span className={styles.menuLabel}>No people found</span>}
        {items.map((it, i) => (
          <span key={(it.isNew ? 'new:' : '') + it.name} role="option" aria-selected={it.checked}
            className={`${styles.menuItem} ${i === active ? styles.menuActive : ''}`}
            onMouseEnter={() => setActive(i)}
            onMouseDown={e => e.preventDefault()}
            onClick={() => toggle(it)}>
            {it.isNew
              ? <Icon html={ICON.add} />
              : <Checkbox checked={it.checked} readOnly tabIndex={-1} aria-hidden className={styles.comboCheck} />}
            <span className={styles.comboName}>{it.isNew ? `Add “${it.name}”` : it.name}</span>
            {it.hint && <span className={styles.comboHint}>{fieldLabel(it.hint)}</span>}
          </span>
        ))}
      </span>
    </span>
  )
}
