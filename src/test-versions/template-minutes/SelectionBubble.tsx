/* Floating toolbar over a text selection in the Minutes document
   (template-minutes test page). Left to right:

     block type ▾ · B I U S code link · comment  suggest edit · ⋯

   Formatting runs on the selection through the shared editor commands; the
   comment / suggest-edit buttons hand the selection to the comments hook.
   The bubble never takes focus, so the selection survives every click. */

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Button } from '../../components/Button/Button'
import { Tooltip } from '../../components/Tooltip/Tooltip'
import { actions } from '../../icons/actions'
import { arrows } from '../../icons/arrows'
import { communication } from '../../icons/communication'
import { custom } from '../../icons/custom'
import { editor } from '../../icons/editor'
import { functional } from '../../icons/functional'
import { condition } from '../../icons/condition'
import * as cmd from '../../meeting/editor/editorCommands'
import { LinkDialog } from '../../meeting/editor/EditorDialogs'
import { Icon } from '../../meeting/minutesControls'
import styles from './SelectionBubble.module.css'

const find = (set: { name: string; svg: string }[], name: string) => set.find(i => i.name === name)!.svg
const I = {
  bold: find(editor, 'bold'),
  italic: find(editor, 'italic'),
  underline: find(editor, 'underline'),
  strike: find(custom, 'strikethrough'),
  code: find(custom, 'code'),
  link: find(actions, 'link'),
  comment: find(communication, 'comment'),
  edit: find(actions, 'edit-alt'),
  more: find(functional, 'ellipsis-h'),
  chevron: find(arrows, 'angle-down-big'),
  check: find(condition, 'check'),
  superscript: find(custom, 'superscript'),
  subscript: find(custom, 'subscript'),
  highlight: find(editor, 'hightlight-color'),
  clear: find(editor, 'clear-formating'),
}

type BlockKey = 'p' | 'h1' | 'h2' | 'h3' | 'blockquote'
const BLOCK_ITEMS: { value: BlockKey; label: string }[] = [
  { value: 'p', label: 'Paragraph' },
  { value: 'h1', label: 'Heading 1' },
  { value: 'h2', label: 'Heading 2' },
  { value: 'h3', label: 'Heading 3' },
  { value: 'blockquote', label: 'Quote' },
]

const GAP = 8          /* --space-8 between selection and bubble */
const EST_W = 420      /* first-frame width estimate, refined after render */

function docRange(root: HTMLElement | null) {
  const sel = window.getSelection()
  if (!root || !sel || sel.rangeCount === 0 || sel.isCollapsed) return null
  const r = sel.getRangeAt(0)
  if (!root.contains(r.commonAncestorContainer) || !r.toString().trim()) return null
  return r
}

const anchorEl = (root: HTMLElement) => {
  const n = window.getSelection()?.anchorNode
  const el = n && (n.nodeType === Node.ELEMENT_NODE ? n as HTMLElement : n.parentElement)
  return el && root.contains(el) ? el : null
}

function readFormat(root: HTMLElement) {
  const el = anchorEl(root)
  const blockEl = el?.closest('h1, h2, h3, blockquote, p, li, td')
  const tag = blockEl?.tagName.toLowerCase()
  const block: BlockKey | null = tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'blockquote' || tag === 'p' ? tag : null
  return {
    block,
    bold: document.queryCommandState('bold'),
    italic: document.queryCommandState('italic'),
    underline: document.queryCommandState('underline'),
    strike: document.queryCommandState('strikeThrough'),
    code: !!el?.closest('code'),
  }
}

/** Wraps the selection in <code>, or unwraps the <code> the caret is in. */
function toggleCode(root: HTMLElement) {
  const el = anchorEl(root)
  const code = el?.closest('code')
  if (code && root.contains(code)) {
    const parent = code.parentNode!
    while (code.firstChild) parent.insertBefore(code.firstChild, code)
    parent.removeChild(code)
    parent.normalize()
    return
  }
  const r = docRange(root)
  if (!r) return
  const c = document.createElement('code')
  c.appendChild(r.extractContents())
  r.insertNode(c)
  const sel = window.getSelection()!
  const nr = document.createRange()
  nr.selectNodeContents(c)
  sel.removeAllRanges()
  sel.addRange(nr)
}

export function SelectionBubble({ docRef, scrollRef, enabled, onComment, onSuggest }: {
  docRef: RefObject<HTMLDivElement | null>
  scrollRef: RefObject<HTMLDivElement | null>
  enabled: boolean
  onComment: () => void
  onSuggest: () => void
}) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const [fmt, setFmt] = useState(() => ({ block: null as BlockKey | null, bold: false, italic: false, underline: false, strike: false, code: false }))
  const [menu, setMenu] = useState<'block' | 'more' | null>(null)
  const [linkRoot, setLinkRoot] = useState<HTMLElement | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const width = useRef(EST_W)

  /* Follow the selection: show above it (below when there's no room). */
  useEffect(() => {
    if (!enabled) { setPos(null); return }
    const place = () => {
      const root = docRef.current
      const scroll = scrollRef.current
      const r = docRange(root)
      if (!r || !root || !scroll) { setPos(null); setMenu(null); return }
      const rect = r.getBoundingClientRect()
      const s = scroll.getBoundingClientRect()
      const h = ref.current?.offsetHeight ?? 48
      const roomAbove = rect.top - s.top > h + GAP
      const top = (roomAbove ? rect.top - h - GAP : rect.bottom + GAP) - s.top + scroll.scrollTop
      const maxLeft = scroll.clientWidth - width.current - GAP
      const left = Math.max(GAP, Math.min(rect.left - s.left + scroll.scrollLeft, maxLeft))
      setPos({ top, left })
      setFmt(readFormat(root))
    }
    document.addEventListener('selectionchange', place)
    return () => document.removeEventListener('selectionchange', place)
  }, [docRef, scrollRef, enabled])

  /* Measure the real width once shown, so the clamp above is exact next time. */
  useLayoutEffect(() => { if (ref.current) width.current = ref.current.offsetWidth }, [pos])

  const run = (fn: (root: HTMLElement) => void) => () => {
    const root = docRef.current
    if (!root) return
    cmd.trackSelection(root)
    fn(root)
    setMenu(null)
    setFmt(readFormat(root))
  }
  const exec = (command: string, value?: string) => run(() => document.execCommand(command, false, value))

  const btn = (label: string, svg: string, onClick: () => void, active = false) => (
    <Tooltip label={label} position="top">
      <Button variant="tertiary" intent="neutral" size="s" aria-label={label}
        aria-pressed={active} data-state={active ? 'active' : undefined}
        className={styles.btn} iconOnly={<Icon svg={svg} />} onClick={onClick} />
    </Tooltip>
  )
  const row = (label: string, onSelect: () => void, o: { icon?: string; selected?: boolean; className?: string } = {}) => (
    <button key={label} type="button" role="menuitem" className={styles.row} onClick={onSelect}>
      {o.icon && <span className={styles.rowIcon}><Icon svg={o.icon} /></span>}
      <span className={[styles.rowLabel, o.className].filter(Boolean).join(' ')}>{label}</span>
      {o.selected && <span className={styles.rowCheck}><Icon svg={I.check} /></span>}
    </button>
  )

  return (
    <>
      {pos && (
        <div
          ref={ref}
          className={styles.bubble}
          style={{ top: pos.top, left: pos.left }}
          role="toolbar"
          aria-label="Selection"
          onMouseDown={e => e.preventDefault() /* keep the selection */}
        >
          <div className={styles.wrap}>
            <button type="button" className={styles.blockBtn} aria-haspopup="menu" aria-expanded={menu === 'block'}
              onClick={() => setMenu(m => m === 'block' ? null : 'block')}>
              <span>{BLOCK_ITEMS.find(b => b.value === fmt.block)?.label ?? 'Paragraph'}</span>
              <span className={styles.chevron}><Icon svg={I.chevron} /></span>
            </button>
            {menu === 'block' && (
              <div className={styles.menu} role="menu">
                {BLOCK_ITEMS.map(b => row(b.label, exec('formatBlock', `<${b.value}>`), { selected: fmt.block === b.value, className: styles[`block_${b.value}`] }))}
              </div>
            )}
          </div>
          <span className={styles.divider} />
          <div className={styles.group}>
            {btn('Bold', I.bold, exec('bold'), fmt.bold)}
            {btn('Italic', I.italic, exec('italic'), fmt.italic)}
            {btn('Underline', I.underline, exec('underline'), fmt.underline)}
            {btn('Strikethrough', I.strike, exec('strikeThrough'), fmt.strike)}
            {btn('Code', I.code, run(toggleCode), fmt.code)}
            {btn('Link', I.link, () => { const r = docRef.current; if (r) { cmd.trackSelection(r); setLinkRoot(r) } })}
          </div>
          <span className={styles.divider} />
          <div className={styles.group}>
            {btn('Comment', I.comment, onComment)}
            {btn('Suggest edit', I.edit, onSuggest)}
            <div className={styles.wrap}>
              {btn('More', I.more, () => setMenu(m => m === 'more' ? null : 'more'), menu === 'more')}
              {menu === 'more' && (
                <div className={[styles.menu, styles.menuRight].join(' ')} role="menu">
                  {row('Superscript', exec('superscript'), { icon: I.superscript })}
                  {row('Subscript', exec('subscript'), { icon: I.subscript })}
                  {row('Highlight', exec('hiliteColor', '#FFF4B4'), { icon: I.highlight })}
                  {row('Clear formatting', exec('removeFormat'), { icon: I.clear })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {linkRoot && <LinkDialog root={linkRoot} onClose={() => setLinkRoot(null)} />}
    </>
  )
}
