/* EditorToolbar — formatting toolbar of the Minutes document (right pane of
   MinutesTab). Order follows the responsive toolbar spec:

     contents · undo redo · block  font  size · B I U text-colour ▾
     highlight ▾ · align ▾ line-height ▾ bullets ▾ numbers indent outdent ·
     link image table ▾ · ⋯ (horizontal rule · superscript · subscript ·
     clear formatting · find and replace · word count)

   Built from DS Buttons (tertiary M) and icons, with the Board book Version 6
   bar as the source of truth for dimensions: 8 / 16 padding, 40px buttons,
   2px between buttons in a group, 24px between groups with a divider; split
   buttons (tool + chevron) abut; dropdowns use the Board book menu (240px,
   4px padding, elevation-100) and its row style; selects use the DS
   Dropdown S trigger (as the Board book document select).

   Responsive: the bar's width picks a tier (all ≥1580 · optimised ≥1200 ·
   compact ≥968 · tablet ≥640 · mobile), each showing fewer tools; what a tier
   drops, and any group that still doesn't fit (measured from a hidden copy),
   moves into the ⋯ menu under Text formatting / Paragraph formatting /
   Insert, above Other tools.

   Missing DS icons are drawn in src/icons/custom.ts (see its header list). */

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Button } from '../../components/Button/Button'
import { Tooltip } from '../../components/Tooltip/Tooltip'
import { actions } from '../../icons/actions'
import { arrows } from '../../icons/arrows'
import { condition } from '../../icons/condition'
import { custom } from '../../icons/custom'
import { editor } from '../../icons/editor'
import { files } from '../../icons/files'
import { functional } from '../../icons/functional'
import * as cmd from './editorCommands'
import { BLOCKS, EMPTY_STATE, FONT_NAMES, FONT_SIZES, LINE_HEIGHTS, type Align, type EditorState, type ListStyle } from './editorCommands'
import { FindReplaceDialog, ImageDialog, LinkDialog, PropertiesDialog, WordCountDialog, type PropsKind } from './EditorDialogs'
import styles from './EditorToolbar.module.css'

const find = (set: { name: string; svg: string }[], name: string) => set.find(i => i.name === name)!.svg
const I = {
  contentsOpen: find(actions, 'sidebar-opened'),
  contentsClosed: find(actions, 'sidebar-closed'),
  undo: find(arrows, 'undo'),
  redo: find(arrows, 'redo'),
  bold: find(editor, 'bold'),
  italic: find(editor, 'italic'),
  underline: find(editor, 'underline'),
  outdent: find(editor, 'left-indent'),
  indent: find(custom, 'indent'),
  left: find(editor, 'align-left'),
  center: find(editor, 'align-center'),
  right: find(editor, 'align-right'),
  justify: find(editor, 'align-justify'),
  list: find(editor, 'list-ul'),
  listOrdered: find(editor, 'list-ol-alt'),
  superscript: find(custom, 'superscript'),
  subscript: find(custom, 'subscript'),
  link: find(actions, 'link'),
  image: find(files, 'image'),
  highlight: find(editor, 'hightlight-color'),
  textColor: find(editor, 'text-color'),
  lineHeight: find(editor, 'line-height'),
  rule: find(editor, 'divider'),
  table: find(editor, 'web-grid-alt'),
  clear: find(editor, 'clear-formating'),
  search: find(actions, 'search'),
  wordCount: find(editor, 'word-count'),
  more: find(functional, 'ellipsis-h'),
  chevronDown: find(arrows, 'angle-down-fill'),
  chevronUp: find(arrows, 'angle-up-fill'),
  selectChevron: find(arrows, 'angle-down-big'),
  submenu: find(arrows, 'angle-right-b'),
  check: find(condition, 'check'),
  palette: find(custom, 'color-palette'),
  none: find(custom, 'color-none'),
  copy: find(actions, 'copy'),
  cut: find(custom, 'cut'),
  paste: find(custom, 'paste'),
  cellProps: find(custom, 'table-cell-properties'),
  merge: find(custom, 'table-merge-cells'),
  split: find(custom, 'table-split-cell'),
  rowBefore: find(custom, 'table-row-insert-before'),
  rowAfter: find(custom, 'table-row-insert-after'),
  rowDelete: find(custom, 'table-row-delete'),
  rowProps: find(custom, 'table-row-properties'),
  colBefore: find(custom, 'table-column-insert-before'),
  colAfter: find(custom, 'table-column-insert-after'),
  colDelete: find(custom, 'table-column-delete'),
  tableDelete: find(custom, 'table-delete'),
}
const LIST_ICON: Record<ListStyle, string> = {
  default: find(custom, 'list-style-default'),
  disc: find(custom, 'list-style-disc'),
  circle: find(custom, 'list-style-circle'),
  square: find(custom, 'list-style-square'),
}

const Ico = ({ svg }: { svg: string }) => <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: svg }} />

/* Content colours of the document — the same palette as the editor on dev
   (they colour the user's text, so they are data, not UI tokens). */
const SWATCHES: { name: string; value: string }[] = [
  { name: 'Light green', value: '#bfedd2' }, { name: 'Light yellow', value: '#fbeeb8' }, { name: 'Light red', value: '#f8cac6' },
  { name: 'Light purple', value: '#eccafa' }, { name: 'Light blue', value: '#c2e0f4' },
  { name: 'Green', value: '#2dc26b' }, { name: 'Yellow', value: '#f1c40f' }, { name: 'Red', value: '#e03e2d' },
  { name: 'Purple', value: '#b96ad9' }, { name: 'Blue', value: '#3598db' },
  { name: 'Dark turquoise', value: '#169179' }, { name: 'Orange', value: '#e67e23' }, { name: 'Dark red', value: '#ba372a' },
  { name: 'Dark purple', value: '#843fa1' }, { name: 'Dark blue', value: '#236fa1' },
  { name: 'Light gray', value: '#ecf0f1' }, { name: 'Medium gray', value: '#ced4d9' }, { name: 'Gray', value: '#95a5a6' },
  { name: 'Dark gray', value: '#7e8c8d' }, { name: 'Navy blue', value: '#34495e' },
]
const BLACK = '#000000'
const WHITE = '#ffffff'
const DEFAULT_HIGHLIGHT = '#f1c40f'

const ALIGNS: { value: Align; label: string }[] = [
  { value: 'left', label: 'Left' }, { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' }, { value: 'justify', label: 'Justify' },
]
const LIST_STYLES: { value: ListStyle; label: string }[] = [
  { value: 'default', label: 'Default' }, { value: 'disc', label: 'Disc' },
  { value: 'circle', label: 'Circle' }, { value: 'square', label: 'Square' },
]

type GroupKey = 'contents' | 'history' | 'text' | 'format' | 'paragraph' | 'insert'
type ItemKey =
  | 'undo' | 'redo' | 'block' | 'font' | 'size' | 'bold' | 'italic' | 'underline' | 'color' | 'highlight'
  | 'align' | 'lineHeight' | 'bullet' | 'numbered' | 'indent' | 'outdent' | 'link' | 'image' | 'table'

/* Contents stays pinned left; the groups are centred, separated by a divider.
   Order follows the responsive toolbar spec: document actions · text style
   (block, font, size) · text formatting (B I U, colours) · paragraph (align,
   line height, lists, indent) · insert (link, image, table). */
const TOOLS: GroupKey[] = ['history', 'text', 'format', 'paragraph', 'insert']
const GROUP_ITEMS: Record<Exclude<GroupKey, 'contents'>, ItemKey[]> = {
  history: ['undo', 'redo'],
  text: ['block', 'font', 'size'],
  format: ['bold', 'italic', 'underline', 'color', 'highlight'],
  paragraph: ['align', 'lineHeight', 'bullet', 'numbered', 'indent', 'outdent'],
  insert: ['link', 'image', 'table'],
}
const ALL_ITEMS: ItemKey[] = TOOLS.flatMap(g => GROUP_ITEMS[g as Exclude<GroupKey, 'contents'>])

/* Responsive tiers, picked from the width of the bar. Tools that a tier drops
   move into the ⋯ menu (rare tools — horizontal rule, super/subscript, clear
   formatting — always live there). */
type Tier = 'all' | 'optimised' | 'compact' | 'tablet' | 'mobile'
const TIER_MIN: [Tier, number][] = [['all', 1580], ['optimised', 1200], ['compact', 968], ['tablet', 640], ['mobile', 0]]
const TIER_ITEMS: Record<Tier, ItemKey[]> = {
  all: ALL_ITEMS,
  optimised: ALL_ITEMS.filter(i => i !== 'numbered'),
  compact: ['undo', 'redo', 'font', 'size', 'bold', 'italic', 'underline', 'color', 'highlight', 'align', 'lineHeight', 'link'],
  tablet: ['undo', 'redo', 'font', 'size', 'bold', 'italic', 'underline', 'align', 'lineHeight'],
  mobile: ['undo', 'redo', 'bold', 'italic', 'underline', 'color', 'highlight'],
}
const SECTIONS: { title: string; items: ItemKey[] }[] = [
  { title: 'Document actions', items: ['undo', 'redo'] },
  { title: 'Text formatting', items: ['block', 'font', 'size', 'bold', 'italic', 'underline', 'color', 'highlight'] },
  { title: 'Paragraph formatting', items: ['align', 'lineHeight', 'bullet', 'numbered', 'indent', 'outdent'] },
  { title: 'Insert', items: ['link', 'image', 'table'] },
]
type MenuKey = 'font' | 'size' | 'align' | 'listStyle' | 'highlight' | 'color' | 'block' | 'lineHeight' | 'table'
type Place = 'bar' | 'measure'
type Dialog = null | { kind: 'find' | 'words' | 'link' | 'image'; root: HTMLElement } | { kind: 'props'; root: HTMLElement; of: PropsKind; el: HTMLElement }

const GROUP_GAP = 24   /* --space-24, Board book V6 */
const BAR_PAD_X = 16   /* --space-16 */
const MORE_W = 40      /* DS Button M icon-only */

const pt = (n: number) => `${n}pt`

/** Light swatches get a dark check mark, dark ones a white one. */
const isLight = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 160
}
const lh = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(n))

/** Highlight / text-colour icons with their colour bar painted in `color`. */
const tinted = (svg: string, color: string, which: 'highlight' | 'text') =>
  which === 'highlight'
    ? svg.replace('#F1C400', color || DEFAULT_HIGHLIGHT)
    : svg.replace('<path d="M19.002 17.0034V20.0034H0.996094V17.0034H19.002Z" fill="currentColor"/>',
      `<path d="M19.002 17.0034V20.0034H0.996094V17.0034H19.002Z" fill="${color}"/>`)

/* ── floating panel that stays inside the viewport ─────────────────────── */

function Pop({ children, className, label, role = 'menu', side = 'below' }: {
  children: ReactNode; className?: string; label: string; role?: string; side?: 'below' | 'left'
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [flip, setFlip] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setFlip(side === 'below' ? r.right > window.innerWidth - 8 : r.left < 8)
  }, [side])
  const cls = side === 'below'
    ? [styles.menu, flip ? styles.menuEnd : '', className]
    : [styles.menu, styles.submenu, flip ? styles.submenuRight : '', className]
  return <div ref={ref} className={cls.filter(Boolean).join(' ')} role={role} aria-label={label}>{children}</div>
}

function Row({ label, icon, selected, disabled, onSelect, submenu, onHover, labelClassName, labelStyle, role = 'menuitem' }: {
  label: string; icon?: string; selected?: boolean; disabled?: boolean; onSelect?: () => void
  submenu?: boolean; onHover?: () => void; labelClassName?: string; labelStyle?: React.CSSProperties
  role?: 'menuitem' | 'menuitemradio'
}) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={role === 'menuitemradio' ? !!selected : undefined}
      aria-haspopup={submenu ? 'menu' : undefined}
      disabled={disabled}
      className={[styles.row, selected ? styles.rowSelected : ''].filter(Boolean).join(' ')}
      onClick={onSelect}
      onMouseEnter={onHover}
      onFocus={onHover}
    >
      {icon !== undefined && <span className={styles.rowIcon} aria-hidden="true">{icon && <Ico svg={icon} />}</span>}
      <span className={[styles.rowLabel, labelClassName].filter(Boolean).join(' ')} style={labelStyle}>{label}</span>
      {selected && role === 'menuitemradio' && <span className={styles.rowCheck} aria-hidden="true"><Ico svg={I.check} /></span>}
      {submenu && <span className={styles.rowCheck} aria-hidden="true"><Ico svg={I.submenu} /></span>}
    </button>
  )
}

const Divider = () => <span className={styles.divider} aria-hidden="true" />

/* ── toolbar ───────────────────────────────────────────────────────────── */

export interface EditorToolbarProps {
  /** The contentEditable document. */
  docRef: RefObject<HTMLElement | null>
  contentsOpen: boolean
  onToggleContents: () => void
  /** Optional extra controls at the right end of the bar, before ⋯ (e.g. Comments). */
  trailing?: ReactNode
}

export function EditorToolbar({ docRef, contentsOpen, onToggleContents, trailing }: EditorToolbarProps) {
  const [st, setSt] = useState<EditorState>(EMPTY_STATE)
  const [menu, setMenu] = useState<MenuKey | null>(null)
  const [sub, setSub] = useState<'insert' | 'cell' | 'row' | 'column' | null>(null)
  const [msub, setMsub] = useState<string | null>(null)   /* open submenu of the ⋯ menu */
  const [drawer, setDrawer] = useState(false)
  const [visible, setVisible] = useState(TOOLS.length)
  const [barW, setBarW] = useState(TIER_MIN[0][1])
  const [dialog, setDialog] = useState<Dialog>(null)
  const [lastHighlight, setLastHighlight] = useState(DEFAULT_HIGHLIGHT)
  const [lastColor, setLastColor] = useState(BLACK)
  const [grid, setGrid] = useState({ r: 0, c: 0 })

  const rootRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)
  const colorInput = useRef<HTMLInputElement>(null)
  const colorTarget = useRef<'highlight' | 'color'>('color')

  const refresh = useCallback(() => { const r = docRef.current; if (r) setSt(cmd.readState(r)) }, [docRef])

  /* Track the caret in the document. */
  useEffect(() => {
    const onSel = () => {
      const r = docRef.current
      const sel = window.getSelection()
      if (!r || !sel || !sel.anchorNode || !r.contains(sel.anchorNode)) return
      cmd.trackSelection(r)
      setSt(cmd.readState(r))
    }
    document.addEventListener('selectionchange', onSel)
    const r = docRef.current
    r?.addEventListener('input', refresh)
    return () => { document.removeEventListener('selectionchange', onSel); r?.removeEventListener('input', refresh) }
  }, [docRef, refresh])

  /* Close menus on outside click / Escape. */
  const closeAll = useCallback(() => { setMenu(null); setSub(null); setMsub(null); setDrawer(false) }, [])
  useEffect(() => {
    if (!menu && !drawer) return
    const onDown = (e: MouseEvent) => { if (!rootRef.current?.contains(e.target as Node)) closeAll() }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (menu) { setMenu(null); setSub(null) } else setDrawer(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [menu, drawer, closeAll])

  /* The bar's width picks the tier; groups of the tier that still don't fit
     move, from the end, into the ⋯ menu. */
  const tier: Tier = (TIER_MIN.find(([, min]) => barW >= min) ?? TIER_MIN[TIER_MIN.length - 1])[0]
  const tierSet = useMemo(() => new Set(TIER_ITEMS[tier]), [tier])
  const barGroups = TOOLS
    .map(g => ({ key: g, items: GROUP_ITEMS[g as Exclude<GroupKey, 'contents'>].filter(i => tierSet.has(i)) }))
    .filter(g => g.items.length)

  useLayoutEffect(() => {
    const bar = barRef.current
    if (!bar) return
    const ro = new ResizeObserver(() => setBarW(bar.clientWidth))
    setBarW(bar.clientWidth)
    ro.observe(bar)
    return () => ro.disconnect()
  }, [])

  const hasTrailing = !!trailing
  useLayoutEffect(() => {
    const measure = measureRef.current
    if (!measure) return
    const widths = Array.from(measure.children).map(c => (c as HTMLElement).offsetWidth)
    /* Contents (left) and ⋯ (right) get equal side columns so the tools stay centred. */
    const trailW = hasTrailing ? MORE_W + 2 : 0   /* one icon button + 2px group gap */
    const avail = barW - BAR_PAD_X * 2 - (MORE_W + trailW + GROUP_GAP) * 2
    let used = 0
    let n = 0
    for (const w of widths) {
      const next = used + (n ? GROUP_GAP : 0) + w
      if (next > avail) break
      used = next
      n++
    }
    setVisible(n)
  }, [barW, tier, hasTrailing])

  /** Runs a command on the document, then re-reads the state. */
  const act = (fn: (root: HTMLElement) => void, close = true) => () => {
    const r = docRef.current
    if (!r) return
    fn(r)
    if (close) { setMenu(null); setSub(null); setMsub(null); setDrawer(false) }
    setSt(cmd.readState(r))
  }
  const toggleMenu = (key: MenuKey) => { setSub(null); setMenu(m => (m === key ? null : key)) }

  /* ── control builders ─────────────────────────────────────────────── */

  const btn = (label: string, svg: string, onClick: () => void, o: { active?: boolean; disabled?: boolean; pressable?: boolean } = {}) => (
    <Tooltip label={label} position="bottom">
      <Button
        variant="tertiary" intent="neutral" size="m"
        aria-label={label}
        aria-pressed={o.pressable ? !!o.active : undefined}
        data-state={o.active ? 'active' : undefined}
        disabled={o.disabled}
        iconOnly={<Ico svg={svg} />}
        onClick={onClick}
      />
    </Tooltip>
  )

  /** Icon + chevron in one button that opens a menu (align, line height, table). */
  const menuBtn = (key: MenuKey, label: string, svg: string, place: Place) => (
    <Tooltip label={label} position="bottom">
      <Button
        variant="tertiary" intent="neutral" size="m"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={place !== 'measure' && menu === key}
        data-state={place !== 'measure' && menu === key ? 'active' : undefined}
        iconLeft={<Ico svg={svg} />}
        iconRight={<Ico svg={menu === key && place !== 'measure' ? I.chevronUp : I.chevronDown} />}
        onClick={() => toggleMenu(key)}
      />
    </Tooltip>
  )

  /** Split toggle: the tool button runs it, the chevron opens its options. */
  const splitBtn = (key: MenuKey, label: string, optionsLabel: string, svg: string, onMain: () => void, active: boolean, place: Place) => (
    <div className={styles.split}>
      {btn(label, svg, onMain, { active, pressable: key === 'listStyle' })}
      <Tooltip label={optionsLabel} position="bottom">
        <Button
          variant="tertiary" intent="neutral" size="m"
          aria-label={optionsLabel}
          aria-haspopup="menu"
          aria-expanded={place !== 'measure' && menu === key}
          data-state={place !== 'measure' && menu === key ? 'active' : undefined}
          iconOnly={<Ico svg={menu === key && place !== 'measure' ? I.chevronUp : I.chevronDown} />}
          onClick={() => toggleMenu(key)}
        />
      </Tooltip>
    </div>
  )

  /** DS Dropdown S trigger, as the Board book document select. */
  const select = (key: MenuKey, label: string, value: string, widthCls: string) => (
    <Tooltip label={label} position="bottom">
      <button
        type="button"
        className={[styles.select, widthCls].join(' ')}
        aria-label={`${label}: ${value}`}
        aria-haspopup="listbox"
        aria-expanded={menu === key}
        onClick={() => toggleMenu(key)}
      >
        <span className={styles.selectValue}>{value}</span>
        <span className={[styles.selectChevron, menu === key ? styles.selectChevronUp : ''].join(' ')} aria-hidden="true"><Ico svg={I.selectChevron} /></span>
      </button>
    </Tooltip>
  )

  const openColor = (target: 'highlight' | 'color') => {
    colorTarget.current = target
    const r = docRef.current
    if (r) cmd.trackSelection(r)
    colorInput.current?.click()
  }

  const colorPanel = (target: 'highlight' | 'color', side: 'below' | 'left' = 'below') => {
    const current = target === 'highlight' ? st.hiliteColor : st.foreColor
    const apply = (value: string) => act(r => {
      if (target === 'highlight') { cmd.setHiliteColor(r, value); if (value) setLastHighlight(value) }
      else { cmd.setForeColor(r, value); if (value) setLastColor(value) }
    })
    /* Figma "Color swatch": 32×32 cell, 22×22 fill (radius 4); selected adds a 2px
       ring in the swatch colour and a white check. */
    const swatch = (s: { name: string; value: string }) => (
      <button
        key={s.value}
        type="button"
        role="menuitemradio"
        aria-checked={current === s.value}
        aria-label={s.name}
        title={s.name}
        className={styles.swatch}
        style={{ '--swatch': s.value } as React.CSSProperties}
        onClick={apply(s.value)}
      >
        <span className={[styles.swatchFill, s.value === WHITE ? styles.swatchLight : ''].filter(Boolean).join(' ')}>
          {current === s.value && <span className={[styles.swatchCheck, isLight(s.value) ? styles.swatchCheckDark : ''].join(' ')}><Ico svg={I.check} /></span>}
        </span>
      </button>
    )
    return (
      <Pop label={target === 'highlight' ? 'Background color' : 'Text color'} className={styles.colorMenu} side={side}>
        <div className={styles.swatches}>{SWATCHES.map(swatch)}</div>
        <div className={styles.swatchExtras}>
          {swatch({ name: 'Black', value: BLACK })}
          {swatch({ name: 'White', value: WHITE })}
          <Tooltip label="Remove color" position="bottom">
            <button type="button" role="menuitem" aria-label="Remove color" className={[styles.swatch, styles.swatchNone].join(' ')} onClick={apply('')}>
              <Ico svg={I.none} />
            </button>
          </Tooltip>
          <span className={styles.swatchSpacer} />
          <Tooltip label="Custom color" position="bottom">
            <button type="button" role="menuitem" aria-label="Custom color" className={[styles.swatch, styles.swatchTool].join(' ')}
              onClick={() => openColor(target)}>
              <Ico svg={I.palette} />
            </button>
          </Tooltip>
        </div>
      </Pop>
    )
  }

  const tableMenu = (side: 'below' | 'left' = 'below') => {
    const off = !st.inTable
    const subPanel = (key: 'insert' | 'cell' | 'row' | 'column', label: string, body: ReactNode) => sub === key && (
      <Pop label={label} side="left">{body}</Pop>
    )
    const props = (of: PropsKind) => act(r => {
      const el = cmd.currentTableEl(r, of)
      if (el) setDialog({ kind: 'props', root: r, of, el })
    })
    return (
      <Pop label="Table" className={styles.menuWide} side={side}>
        <div className={styles.rowWrap}>
          <Row label="Table" icon={I.table} submenu onHover={() => setSub('insert')} onSelect={() => setSub('insert')} />
          {subPanel('insert', 'Insert table', (
            <div className={styles.gridPicker} onMouseLeave={() => setGrid({ r: 0, c: 0 })}>
              <div className={styles.grid} role="grid" aria-label="Table size">
                {Array.from({ length: 10 }, (_, r) => Array.from({ length: 10 }, (_, c) => (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    aria-label={`${r + 1} by ${c + 1} table`}
                    className={[styles.gridCell, r < grid.r && c < grid.c ? styles.gridCellOn : ''].join(' ')}
                    onMouseEnter={() => setGrid({ r: r + 1, c: c + 1 })}
                    onFocus={() => setGrid({ r: r + 1, c: c + 1 })}
                    onClick={act(root => cmd.insertTable(root, r + 1, c + 1))}
                  />
                )))}
              </div>
              <span className={styles.gridLabel}>{grid.r ? `${grid.c} × ${grid.r}` : 'Insert table'}</span>
            </div>
          ))}
        </div>
        <Divider />
        <div className={styles.rowWrap}>
          <Row label="Cell" icon="" submenu onHover={() => setSub('cell')} onSelect={() => setSub('cell')} />
          {subPanel('cell', 'Cell', (<>
            <Row label="Cell properties" icon={I.cellProps} disabled={off} onSelect={props('cell')} />
            <Row label="Merge cells" icon={I.merge} disabled={!st.canMerge} onSelect={act(cmd.mergeCells)} />
            <Row label="Split cell" icon={I.split} disabled={!st.canSplit} onSelect={act(cmd.splitCell)} />
          </>))}
        </div>
        <div className={styles.rowWrap}>
          <Row label="Row" icon="" submenu onHover={() => setSub('row')} onSelect={() => setSub('row')} />
          {subPanel('row', 'Row', (<>
            <Row label="Insert row before" icon={I.rowBefore} disabled={off} onSelect={act(r => cmd.insertRow(r, true))} />
            <Row label="Insert row after" icon={I.rowAfter} disabled={off} onSelect={act(r => cmd.insertRow(r, false))} />
            <Row label="Delete row" icon={I.rowDelete} disabled={off} onSelect={act(cmd.deleteRow)} />
            <Row label="Row properties" icon={I.rowProps} disabled={off} onSelect={props('row')} />
            <Divider />
            <Row label="Cut row" icon={I.cut} disabled={off} onSelect={act(r => cmd.copyRow(r, true))} />
            <Row label="Copy row" icon={I.copy} disabled={off} onSelect={act(r => cmd.copyRow(r))} />
            <Row label="Paste row before" icon={I.paste} disabled={off || !cmd.hasRowClip()} onSelect={act(r => cmd.pasteRow(r, true))} />
            <Row label="Paste row after" icon={I.paste} disabled={off || !cmd.hasRowClip()} onSelect={act(r => cmd.pasteRow(r, false))} />
          </>))}
        </div>
        <div className={styles.rowWrap}>
          <Row label="Column" icon="" submenu onHover={() => setSub('column')} onSelect={() => setSub('column')} />
          {subPanel('column', 'Column', (<>
            <Row label="Insert column before" icon={I.colBefore} disabled={off} onSelect={act(r => cmd.insertColumn(r, true))} />
            <Row label="Insert column after" icon={I.colAfter} disabled={off} onSelect={act(r => cmd.insertColumn(r, false))} />
            <Row label="Delete column" icon={I.colDelete} disabled={off} onSelect={act(cmd.deleteColumn)} />
            <Divider />
            <Row label="Cut column" icon={I.cut} disabled={off} onSelect={act(r => cmd.copyColumn(r, true))} />
            <Row label="Copy column" icon={I.copy} disabled={off} onSelect={act(r => cmd.copyColumn(r))} />
            <Row label="Paste column before" icon={I.paste} disabled={off || !cmd.hasColClip()} onSelect={act(r => cmd.pasteColumn(r, true))} />
            <Row label="Paste column after" icon={I.paste} disabled={off || !cmd.hasColClip()} onSelect={act(r => cmd.pasteColumn(r, false))} />
          </>))}
        </div>
        <Divider />
        <div onMouseEnter={() => setSub(null)}>
          <Row label="Table properties" icon="" disabled={off} onSelect={props('table')} />
          <Row label="Delete table" icon={I.tableDelete} disabled={off} onSelect={act(cmd.deleteTable)} />
        </div>
      </Pop>
    )
  }

  /* ── groups ───────────────────────────────────────────────────────── */

  const live = (place: Place, key: MenuKey) => place !== 'measure' && menu === key

  const fontSel = (place: Place): ReactNode => (
    <span className={styles.wrap}>
      {select('font', 'Font', st.fontName, styles.selectFont)}
      {live(place, 'font') && (
        <Pop label="Fonts" role="listbox">
          {FONT_NAMES.map(f => (
            <Row key={f} role="menuitemradio" label={f} selected={st.fontName === f} labelStyle={{ fontFamily: f }}
              onSelect={act(r => cmd.setFontName(r, f))} />
          ))}
        </Pop>
      )}
    </span>
  )
  const sizeSel = (place: Place): ReactNode => (
    <span className={styles.wrap}>
      {select('size', 'Font size', pt(st.fontSize), styles.selectSize)}
      {live(place, 'size') && (
        <Pop label="Font sizes" role="listbox" className={styles.menuNarrow}>
          {FONT_SIZES.map(sz => (
            <Row key={sz} role="menuitemradio" label={pt(sz)} selected={st.fontSize === sz} onSelect={act(r => cmd.setFontSize(r, sz))} />
          ))}
        </Pop>
      )}
    </span>
  )
  const alignCtl = (place: Place): ReactNode => {
        return <span className={styles.wrap}>
          {menuBtn('align', 'Align', I[st.align], place)}
          {live(place, 'align') && (
            <Pop label="Align">
              {ALIGNS.map(a => (
                <Row key={a.value} role="menuitemradio" label={a.label} icon={I[a.value]} selected={st.align === a.value}
                  onSelect={act(r => cmd.setAlign(r, a.value))} />
              ))}
            </Pop>
          )}
        </span>
  }
  const listCtl = (place: Place): ReactNode => {
        return <span className={styles.wrap}>
          {splitBtn('listStyle', 'Bullet list', 'Bullet list styles', I.list, act(cmd.toggleList), st.list, place)}
          {live(place, 'listStyle') && (
            <Pop label="Bullet list styles" className={styles.listMenu}>
              {LIST_STYLES.map(s => (
                <Tooltip key={s.value} label={s.label} position="bottom">
                  <button type="button" role="menuitemradio" aria-checked={st.list && st.listStyle === s.value} aria-label={s.label}
                    className={[styles.listTile, st.list && st.listStyle === s.value ? styles.listTileOn : ''].join(' ')}
                    onClick={act(r => cmd.setListStyle(r, s.value))}>
                    <Ico svg={LIST_ICON[s.value]} />
                  </button>
                </Tooltip>
              ))}
            </Pop>
          )}
        </span>
  }
  const highlightCtl = (place: Place): ReactNode => {
        return <span className={styles.wrap}>
          {splitBtn('highlight', 'Background color', 'Background color options', tinted(I.highlight, lastHighlight, 'highlight'),
            act(r => cmd.setHiliteColor(r, lastHighlight)), false, place)}
          {live(place, 'highlight') && colorPanel('highlight')}
        </span>
  }
  const colorCtl = (place: Place): ReactNode => {
        return <span className={styles.wrap}>
          {splitBtn('color', 'Text color', 'Text color options', tinted(I.textColor, lastColor, 'text'),
            act(r => cmd.setForeColor(r, lastColor)), false, place)}
          {live(place, 'color') && colorPanel('color')}
        </span>
  }
  const blockCtl = (place: Place): ReactNode => {
        return <span className={styles.wrap}>
          {select('block', 'Blocks', BLOCKS.find(b => b.value === st.block)?.label ?? 'Paragraph', styles.selectBlock)}
          {live(place, 'block') && (
            <Pop label="Blocks" role="listbox">
              {BLOCKS.map(b => (
                <Row key={b.value} role="menuitemradio" label={b.label} selected={st.block === b.value}
                  labelClassName={styles[`block_${b.value}`]} onSelect={act(r => cmd.setBlock(r, b.value))} />
              ))}
            </Pop>
          )}
        </span>
  }
  const lineHeightCtl = (place: Place): ReactNode => {
        return <span className={styles.wrap}>
          {menuBtn('lineHeight', 'Line height', I.lineHeight, place)}
          {live(place, 'lineHeight') && (
            <Pop label="Line height" className={styles.menuNarrow}>
              {LINE_HEIGHTS.map(v => (
                <Row key={v} role="menuitemradio" label={lh(v)} selected={st.lineHeight === v} onSelect={act(r => cmd.setLineHeight(r, v))} />
              ))}
            </Pop>
          )}
        </span>
  }
  const tableCtl = (place: Place): ReactNode => {
        return <span className={styles.wrap}>
          {menuBtn('table', 'Table', I.table, place)}
          {live(place, 'table') && tableMenu()}
        </span>
  }

  const openDialog = (kind: 'link' | 'image' | 'find' | 'words') => () => {
    const r = docRef.current
    if (!r) return
    cmd.trackSelection(r)
    closeAll()
    setDialog({ kind, root: r })
  }

  /** A tool as it appears in the bar. */
  const item = (key: ItemKey, place: Place): ReactNode => {
    switch (key) {
      case 'undo': return btn('Undo', I.undo, act(cmd.undo), { disabled: !st.canUndo })
      case 'redo': return btn('Redo', I.redo, act(cmd.redo), { disabled: !st.canRedo })
      case 'block': return blockCtl(place)
      case 'font': return fontSel(place)
      case 'size': return sizeSel(place)
      case 'bold': return btn('Bold', I.bold, act(cmd.toggleBold), { active: st.bold, pressable: true })
      case 'italic': return btn('Italic', I.italic, act(cmd.toggleItalic), { active: st.italic, pressable: true })
      case 'underline': return btn('Underline', I.underline, act(cmd.toggleUnderline), { active: st.underline, pressable: true })
      case 'color': return colorCtl(place)
      case 'highlight': return highlightCtl(place)
      case 'align': return alignCtl(place)
      case 'lineHeight': return lineHeightCtl(place)
      case 'bullet': return listCtl(place)
      case 'numbered': return btn('Numbered list', I.listOrdered, act(cmd.toggleOrderedList), { active: st.ordered, pressable: true })
      case 'indent': return btn('Increase indent', I.indent, act(cmd.indent))
      case 'outdent': return btn('Decrease indent', I.outdent, act(cmd.outdent))
      case 'link': return btn('Link', I.link, openDialog('link'))
      case 'image': return btn('Image', I.image, openDialog('image'))
      case 'table': return tableCtl(place)
    }
  }

  const group = (key: GroupKey, items: ItemKey[], place: Place): ReactNode => {
    if (key === 'contents') return btn(contentsOpen ? 'Hide contents' : 'Show contents', contentsOpen ? I.contentsOpen : I.contentsClosed, onToggleContents)
    const body = items.map(i => <Fragment key={i}>{item(i, place)}</Fragment>)
    return key === 'text' ? <span className={styles.selects}>{body}</span> : <>{body}</>
  }

  const render = (place: Place, groups: { key: GroupKey; items: ItemKey[] }[]) =>
    groups.map(g => <div key={g.key} className={styles.group} data-group={g.key}>{group(g.key, g.items, place)}</div>)

  const inBar = barGroups.slice(0, visible)
  const shown = new Set(inBar.flatMap(g => g.items))
  const hidden = new Set(ALL_ITEMS.filter(i => !shown.has(i)))

  /* ── ⋯ menu ───────────────────────────────────────────────────────── */

  const plain = (label: string, icon: string, onSelect: () => void, o: { selected?: boolean; disabled?: boolean } = {}) => (
    <Row key={label} role={o.selected !== undefined ? 'menuitemradio' : 'menuitem'} label={label} icon={icon}
      selected={o.selected} disabled={o.disabled} onSelect={onSelect} onHover={() => setMsub(null)} />
  )
  const subRow = (key: string, label: string, icon: string, body: ReactNode) => (
    <div key={key} className={styles.rowWrap}>
      <Row label={label} icon={icon} submenu onHover={() => setMsub(key)} onSelect={() => setMsub(key)} />
      {msub === key && body}
    </div>
  )
  const moreRow = (key: ItemKey): ReactNode => {
    switch (key) {
      case 'undo': return plain('Undo', I.undo, act(cmd.undo), { disabled: !st.canUndo })
      case 'redo': return plain('Redo', I.redo, act(cmd.redo), { disabled: !st.canRedo })
      case 'bold': return plain('Bold', I.bold, act(cmd.toggleBold), { selected: st.bold })
      case 'italic': return plain('Italic', I.italic, act(cmd.toggleItalic), { selected: st.italic })
      case 'underline': return plain('Underline', I.underline, act(cmd.toggleUnderline), { selected: st.underline })
      case 'bullet': return plain('Bullet list', I.list, act(cmd.toggleList), { selected: st.list })
      case 'numbered': return plain('Numbered list', I.listOrdered, act(cmd.toggleOrderedList), { selected: st.ordered })
      case 'indent': return plain('Increase indent', I.indent, act(cmd.indent))
      case 'outdent': return plain('Decrease indent', I.outdent, act(cmd.outdent))
      case 'link': return plain('Link', I.link, openDialog('link'))
      case 'image': return plain('Image', I.image, openDialog('image'))
      case 'block': return subRow('block', 'Text style', '', (
        <Pop label="Text style" role="listbox" side="left">
          {BLOCKS.map(b => (
            <Row key={b.value} role="menuitemradio" label={b.label} selected={st.block === b.value}
              labelClassName={styles[`block_${b.value}`]} onSelect={act(r => cmd.setBlock(r, b.value))} />
          ))}
        </Pop>
      ))
      case 'font': return subRow('font', 'Font', '', (
        <Pop label="Fonts" role="listbox" side="left">
          {FONT_NAMES.map(f => (
            <Row key={f} role="menuitemradio" label={f} selected={st.fontName === f} labelStyle={{ fontFamily: f }}
              onSelect={act(r => cmd.setFontName(r, f))} />
          ))}
        </Pop>
      ))
      case 'size': return subRow('size', 'Font size', '', (
        <Pop label="Font sizes" role="listbox" side="left" className={styles.menuNarrow}>
          {FONT_SIZES.map(sz => (
            <Row key={sz} role="menuitemradio" label={pt(sz)} selected={st.fontSize === sz} onSelect={act(r => cmd.setFontSize(r, sz))} />
          ))}
        </Pop>
      ))
      case 'color': return subRow('color', 'Text color', tinted(I.textColor, lastColor, 'text'), colorPanel('color', 'left'))
      case 'highlight': return subRow('highlight', 'Highlight color', tinted(I.highlight, lastHighlight, 'highlight'), colorPanel('highlight', 'left'))
      case 'align': return subRow('align', 'Align', I[st.align], (
        <Pop label="Align" side="left">
          {ALIGNS.map(a => (
            <Row key={a.value} role="menuitemradio" label={a.label} icon={I[a.value]} selected={st.align === a.value}
              onSelect={act(r => cmd.setAlign(r, a.value))} />
          ))}
        </Pop>
      ))
      case 'lineHeight': return subRow('lineHeight', 'Line height', I.lineHeight, (
        <Pop label="Line height" side="left" className={styles.menuNarrow}>
          {LINE_HEIGHTS.map(v => (
            <Row key={v} role="menuitemradio" label={lh(v)} selected={st.lineHeight === v} onSelect={act(r => cmd.setLineHeight(r, v))} />
          ))}
        </Pop>
      ))
      case 'table': return subRow('table', 'Table', I.table, tableMenu('left'))
    }
  }

  const moreMenu = () => {
    const sections = SECTIONS
      .map(sec => ({ ...sec, items: sec.items.filter(i => hidden.has(i)) }))
      .filter(sec => sec.items.length)
    const titled = sections.length > 0
    return (
      <Pop label="More" className={styles.moreMenu}>
        {sections.map(sec => (
          <Fragment key={sec.title}>
            <div className={styles.sectionLabel}>{sec.title}</div>
            {sec.items.map(moreRow)}
            <Divider />
          </Fragment>
        ))}
        {titled && <div className={styles.sectionLabel}>Other tools</div>}
        {plain('Horizontal rule', I.rule, act(cmd.insertRule))}
        {plain('Superscript', I.superscript, act(cmd.toggleSuperscript), { selected: st.sup })}
        {plain('Subscript', I.subscript, act(cmd.toggleSubscript), { selected: st.sub })}
        {plain('Clear formatting', I.clear, act(cmd.clearFormatting))}
        <Divider />
        {plain('Find and replace', I.search, openDialog('find'))}
        {plain('Word count', I.wordCount, openDialog('words'))}
      </Pop>
    )
  }

  return (
    <div
      ref={rootRef}
      className={styles.root}
      /* Keep the caret in the document: toolbar controls never take focus on click. */
      onMouseDown={e => { if (!(e.target as HTMLElement).closest('input, textarea')) e.preventDefault() }}
    >
      <div ref={barRef} className={styles.bar} role="toolbar" aria-label="Formatting">
        <div className={[styles.group, styles.sideStart].join(' ')}>{group('contents', [], 'bar')}</div>
        <div className={styles.tools}>{render('bar', inBar)}</div>
        <div className={[styles.group, styles.moreGroup, styles.wrap].join(' ')}>
          {trailing}
          {btn('More', I.more, () => { setMenu(null); setSub(null); setMsub(null); setDrawer(d => !d) }, { active: drawer })}
          {drawer && moreMenu()}
        </div>
      </div>

      {/* Hidden copy of every group — measures widths for the overflow split. */}
      <div ref={measureRef} className={styles.measure} aria-hidden="true" inert>
        {render('measure', barGroups)}
      </div>

      <input ref={colorInput} type="color" className={styles.colorInput} tabIndex={-1} aria-hidden="true"
        onChange={e => {
          const v = e.target.value
          act(r => {
            if (colorTarget.current === 'highlight') { cmd.setHiliteColor(r, v); setLastHighlight(v) }
            else { cmd.setForeColor(r, v); setLastColor(v) }
          })()
        }} />

      {dialog?.kind === 'find' && <FindReplaceDialog root={dialog.root} onClose={() => { setDialog(null); refresh() }} />}
      {dialog?.kind === 'link' && <LinkDialog root={dialog.root} onClose={() => { setDialog(null); refresh() }} />}
      {dialog?.kind === 'image' && <ImageDialog root={dialog.root} onClose={() => { setDialog(null); refresh() }} />}
      {dialog?.kind === 'words' && <WordCountDialog root={dialog.root} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'props' && (
        <PropertiesDialog root={dialog.root} kind={dialog.of} el={dialog.el} onClose={() => { setDialog(null); refresh() }} />
      )}
    </div>
  )
}

export default EditorToolbar
