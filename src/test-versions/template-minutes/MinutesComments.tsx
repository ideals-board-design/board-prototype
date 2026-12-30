/* Comments on the Minutes document (template-minutes test page only),
   laid out like Google Docs comments.

   Select text → the comment button (toolbar, or the SelectionBubble over the
   selection) wraps it in a <mark data-cid> and opens a draft card in the
   margin to the right of the page. Every card sits level with its highlight;
   the focused card moves left with a shadow and the others shift so none
   overlap. The bubble's pencil opens a Suggest edit draft instead (✓ accept
   replaces the text, ✕ reject keeps it). ✓ on a comment resolves it: the
   highlight goes and the card leaves the margin. The round chevron on the
   divider hides / shows the margin. State is local — nothing is persisted. */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Avatar } from '../../components/Avatar/Avatar'
import { Button } from '../../components/Button/Button'
import { TextArea } from '../../components/TextArea/TextArea'
import { Tooltip } from '../../components/Tooltip/Tooltip'
import { ActionMenu } from '../../meeting/ActionMenu'
import { actions } from '../../icons/actions'
import { arrows } from '../../icons/arrows'
import { communication } from '../../icons/communication'
import { condition } from '../../icons/condition'
import { Icon } from '../../meeting/minutesControls'
import styles from './MinutesComments.module.css'
import { SelectionBubble } from './SelectionBubble'

const commentSvg = communication.find(i => i.name === 'comment')!.svg
const closeSvg = actions.find(i => i.name === 'multiply')!.svg
const trashSvg = actions.find(i => i.name === 'trash-alt')!.svg
const checkSvg = condition.find(i => i.name === 'check')!.svg
const chevronRightSvg = arrows.find(i => i.name === 'angle-right-fill')!.svg
const chevronLeftSvg = arrows.find(i => i.name === 'angle-left-fill')!.svg

/** Class of a comment highlight in the document (used by the seeded mark too). */
export const MARK_CLASS = styles.mark

type Person = { name: string; initials: string; src?: string }
/* As in the Figma flow: the signed-in secretary is Olivia Thompson; the seeded
   comment is from Michael Donaldson. */
const ME: Person = { name: 'Olivia Thompson', initials: 'OT', src: 'https://i.pravatar.cc/64?img=47' }
const MICHAEL: Person = { name: 'Michael Donaldson', initials: 'MD' }

type Reply = { id: string; author: Person; text: string; at: number }
type Outcome = 'accepted' | 'rejected'
type Comment = {
  id: string; author: Person; quote: string; text: string; at: number; resolved: boolean; replies: Reply[]
  /** Suggest edit: replacement text for the quote; outcome once decided. */
  suggestion?: string; outcome?: Outcome
}
type DraftKind = 'comment' | 'suggest'

/** Id of the comment seeded in the default document (see DOC_CONTENT). */
export const SEED_CID = 'c-seed'
const SEED: Comment = {
  id: SEED_CID,
  author: MICHAEL,
  quote: 'Meeting held via Zoom',
  text: 'Should we also mention that two directors joined in person?',
  at: Date.now() - 2 * 3600_000,
  resolved: false,
  replies: [],
}

const uid = () => `c-${Math.random().toString(36).slice(2, 9)}`

/** Google Docs style stamp: "10:17 AM Today" / "10:17 AM Mar 26". */
function stamp(at: number) {
  const d = new Date(at)
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const today = new Date().toDateString() === d.toDateString()
  return `${time} ${today ? 'Today' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
}

/* ── DOM helpers on the contentEditable document ──────────────────────── */

const marksOf = (root: HTMLElement, id: string) => Array.from(root.querySelectorAll<HTMLElement>(`mark[data-cid="${id}"]`))

/** Wraps every text node the range covers (split at its ends) in a mark. */
function wrapRange(root: HTMLElement, range: Range, id: string) {
  const texts: Text[] = []
  const walker = document.createTreeWalker(range.commonAncestorContainer.nodeType === Node.TEXT_NODE
    ? range.commonAncestorContainer.parentNode!
    : range.commonAncestorContainer, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (range.intersectsNode(n) && n.textContent?.trim() && root.contains(n)) texts.push(n as Text)
  }
  texts.forEach(t => {
    let node = t
    if (node === range.endContainer && range.endOffset < node.length) node.splitText(range.endOffset)
    if (node === range.startContainer && range.startOffset > 0) node = node.splitText(range.startOffset)
    if (!node.textContent?.trim()) return
    const mark = document.createElement('mark')
    mark.className = styles.mark
    mark.dataset.cid = id
    node.parentNode!.insertBefore(mark, node)
    mark.appendChild(node)
  })
}

function unwrap(root: HTMLElement | null, id: string) {
  if (!root) return
  marksOf(root, id).forEach(m => {
    const parent = m.parentNode!
    while (m.firstChild) parent.insertBefore(m.firstChild, m)
    parent.removeChild(m)
    parent.normalize()
  })
}

function setMarkState(root: HTMLElement | null, activeId: string | null) {
  if (!root) return
  root.querySelectorAll<HTMLElement>('mark[data-cid]').forEach(m => {
    m.classList.toggle(styles.markActive, m.dataset.cid === activeId)
  })
}

/** The current selection, when it is a non-empty range inside the document. */
function docSelection(root: HTMLElement | null) {
  const sel = window.getSelection()
  if (!root || !sel || sel.rangeCount === 0 || sel.isCollapsed) return null
  const range = sel.getRangeAt(0)
  if (!root.contains(range.commonAncestorContainer) || !range.toString().trim()) return null
  return range
}

/* ── Hook ─────────────────────────────────────────────────────────────── */

const CARD_GAP = 8      /* --space-8 between stacked cards */
/** Card top sits this far above its highlight, so the comment line (below the
    12px padding + 36px author row + 8px gap) is level with the text (Figma). */
const CARD_LIFT = 56
const CARD_MIN_TOP = 16

export function useMinutesComments(docRef: RefObject<HTMLDivElement | null>, scrollRef: RefObject<HTMLDivElement | null>, enabled: boolean) {
  const [comments, setComments] = useState<Comment[]>([SEED])
  const [draft, setDraft] = useState<{ id: string; quote: string; kind: DraftKind } | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  /* Narrow screens start with the margin hidden so the contents pane keeps
     its room (the two never open together there — see useTocAutoCollapse). */
  const [collapsed, setCollapsed] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 1799px)').matches)
  const [tops, setTops] = useState<Record<string, number>>({})
  const [tick, setTick] = useState(0)
  const railRef = useRef<HTMLDivElement>(null)
  const cardRefs = useRef(new Map<string, HTMLDivElement>())

  /* Click on a highlight → open the margin and focus its card; click
     elsewhere in the document → drop the focus. */
  useEffect(() => {
    const root = docRef.current
    if (!root || !enabled) return
    const onClick = (e: MouseEvent) => {
      if (!window.getSelection()?.isCollapsed) return
      const m = (e.target as HTMLElement).closest<HTMLElement>('mark[data-cid]')
      if (!m || m.classList.contains(styles.markResolved)) { setActiveId(null); return }
      setCollapsed(false)
      setActiveId(m.dataset.cid!)
    }
    root.addEventListener('click', onClick)
    return () => root.removeEventListener('click', onClick)
  }, [docRef, enabled])

  /* Re-align the cards when the document reflows (typing, resize). */
  useEffect(() => {
    const root = docRef.current
    if (!root || !enabled) return
    const bump = () => setTick(t => t + 1)
    const ro = new ResizeObserver(bump)
    ro.observe(root)
    root.addEventListener('input', bump)
    return () => { ro.disconnect(); root.removeEventListener('input', bump) }
  }, [docRef, enabled])

  useEffect(() => { setMarkState(docRef.current, draft?.id ?? activeId) }, [docRef, activeId, draft, comments])

  const cancelDraft = useCallback(() => {
    if (draft) unwrap(docRef.current, draft.id)
    setDraft(null)
  }, [docRef, draft])

  /** Comment (or suggest an edit) on the selection; with no selection the
      toolbar button shows / hides the comments margin. */
  const startDraft = useCallback((kind: DraftKind) => {
    const root = docRef.current
    const range = docSelection(root)
    if (!range || !root) { if (kind === 'comment') setCollapsed(c => !c); return }
    if (draft) unwrap(root, draft.id)
    const id = uid()
    const quote = range.toString().trim().replace(/\s+/g, ' ')
    wrapRange(root, range, id)
    window.getSelection()?.removeAllRanges()
    setDraft({ id, quote, kind })
    setActiveId(id)
    setCollapsed(false)
  }, [docRef, draft])

  const post = (text: string, suggestion?: string) => {
    if (!draft) return
    setComments(cs => [...cs, { id: draft.id, author: ME, quote: draft.quote, text, suggestion, at: Date.now(), resolved: false, replies: [] }])
    setDraft(null)
  }
  /** Accept: the highlighted text becomes the suggestion. Reject: text stays. */
  const decide = (id: string, outcome: Outcome) => {
    const root = docRef.current
    const c = comments.find(x => x.id === id)
    if (root && c && outcome === 'accepted' && c.suggestion !== undefined) {
      marksOf(root, id).forEach((m, i) => { m.textContent = i === 0 ? c.suggestion! : '' })
    }
    unwrap(root, id)
    setComments(cs => cs.map(x => x.id === id ? { ...x, outcome, resolved: true } : x))
    setActiveId(null)
  }
  const reply = (id: string, text: string) =>
    setComments(cs => cs.map(c => c.id === id ? { ...c, replies: [...c.replies, { id: uid(), author: ME, text, at: Date.now() }] } : c))
  /** Resolve (Google ✓): the highlight goes and the card leaves the margin. */
  const resolve = (id: string) => {
    const root = docRef.current
    if (root) marksOf(root, id).forEach(m => m.classList.add(styles.markResolved))
    setComments(cs => cs.map(c => c.id === id ? { ...c, resolved: true } : c))
    setActiveId(null)
  }
  const remove = (id: string) => {
    unwrap(docRef.current, id)
    setComments(cs => cs.filter(c => c.id !== id))
    setActiveId(null)
  }

  /* Cards in the margin: the draft and every open comment whose highlight is
     still in the document. */
  const visible = enabled ? comments.filter(c => !c.resolved) : []
  const ids = [...(draft ? [draft.id] : []), ...visible.map(c => c.id)]
  const showRail = enabled && ids.length > 0
  const idsKey = ids.join(',')
  const focusId = draft?.id ?? activeId

  /* Cards change height as people type a reply — re-align then too. */
  const cardRO = useRef<ResizeObserver | null>(null)
  if (!cardRO.current && typeof ResizeObserver !== 'undefined') cardRO.current = new ResizeObserver(() => setTick(t => t + 1))

  /* Google Docs layout: each card sits level with its highlight; the focused
     card keeps its place and the others move up / down so none overlap. */
  useLayoutEffect(() => {
    const root = docRef.current
    const rail = railRef.current
    if (!root || !rail || collapsed) return
    const railTop = rail.getBoundingClientRect().top
    const items = ids
      .map(id => {
        const m = marksOf(root, id)[0]
        const el = cardRefs.current.get(id)
        return m && el ? { id, want: Math.max(CARD_MIN_TOP, m.getBoundingClientRect().top - railTop - CARD_LIFT), h: el.offsetHeight } : null
      })
      .filter((x): x is { id: string; want: number; h: number } => !!x)
      .sort((a, b) => a.want - b.want)
    let pivot = items.findIndex(x => x.id === focusId)
    if (pivot < 0) pivot = 0
    const next: Record<string, number> = {}
    if (items.length) {
      next[items[pivot].id] = items[pivot].want
      for (let i = pivot + 1; i < items.length; i++) {
        const prev = items[i - 1]
        next[items[i].id] = Math.max(items[i].want, next[prev.id] + prev.h + CARD_GAP)
      }
      for (let i = pivot - 1; i >= 0; i--) {
        const below = items[i + 1]
        next[items[i].id] = Math.min(items[i].want, next[below.id] - items[i].h - CARD_GAP)
      }
    }
    setTops(prev => {
      const same = Object.keys(next).length === Object.keys(prev).length && Object.entries(next).every(([k, v]) => prev[k] === v)
      return same ? prev : next
    })
  }, [docRef, collapsed, idsKey, focusId, tick])   // eslint-disable-line react-hooks/exhaustive-deps -- ids is derived from idsKey

  const focus = (id: string) => {
    setActiveId(id)
    const m = docRef.current && marksOf(docRef.current, id)[0]
    const scroll = scrollRef.current
    if (m && scroll) {
      const r = m.getBoundingClientRect(), s = scroll.getBoundingClientRect()
      if (r.top < s.top || r.bottom > s.bottom) m.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
  }

  const bind = (id: string) => (el: HTMLDivElement | null) => {
    const prev = cardRefs.current.get(id)
    if (prev && prev !== el) cardRO.current?.unobserve(prev)
    if (el) { cardRefs.current.set(id, el); cardRO.current?.observe(el) } else cardRefs.current.delete(id)
  }
  const place = (id: string) => ({ top: tops[id] ?? 0, visibility: tops[id] === undefined ? 'hidden' as const : undefined })

  const toolbarButton: ReactNode = enabled ? (
    <Tooltip label={showRail && !collapsed ? 'Hide comments' : 'Add comment'} position="bottom">
      <Button
        variant="tertiary" intent="neutral" size="m"
        aria-label="Comments"
        data-state={showRail && !collapsed ? 'active' : undefined}
        className={styles.toolbarBtn}
        iconOnly={<Icon svg={commentSvg} />}
        onClick={() => startDraft('comment')}
      />
    </Tooltip>
  ) : null

  const bubble: ReactNode = (
    <SelectionBubble docRef={docRef} scrollRef={scrollRef} enabled={enabled}
      onComment={() => startDraft('comment')} onSuggest={() => startDraft('suggest')} />
  )

  const rail: ReactNode = showRail ? (
    <aside ref={railRef} className={[styles.rail, collapsed && styles.railCollapsed].filter(Boolean).join(' ')} aria-label="Comments">
      <div className={styles.collapse}>
        <div className={styles.collapseBtn}>
          <Tooltip label={collapsed ? 'Show comments' : 'Hide comments'} position="left">
            <Button variant="secondary" intent="neutral" size="s" aria-label={collapsed ? 'Show comments' : 'Hide comments'}
              iconOnly={<Icon svg={collapsed ? chevronLeftSvg : chevronRightSvg} />} onClick={() => setCollapsed(c => !c)} />
          </Tooltip>
        </div>
      </div>
      {!collapsed && (
        <>
          {draft && (
            <DraftCard key={draft.id} cardRef={bind(draft.id)} style={place(draft.id)}
              quote={draft.quote} kind={draft.kind} onCancel={cancelDraft} onPost={post} />
          )}
          {visible.map(c => (
            <CommentCard
              key={c.id}
              cardRef={bind(c.id)}
              style={place(c.id)}
              c={c}
              active={activeId === c.id && !draft}
              onFocus={() => focus(c.id)}
              onReply={t => reply(c.id, t)}
              onResolve={() => resolve(c.id)}
              onDecide={o => decide(c.id, o)}
              onDelete={() => remove(c.id)}
            />
          ))}
        </>
      )}
    </aside>
  ) : null

  /** The margin is on screen (cards showing, not collapsed). */
  const railOpen = showRail && !collapsed
  const hide = useCallback(() => setCollapsed(true), [])

  return { toolbarButton, bubble, rail, railOpen, hide }
}

/* ── Cards ────────────────────────────────────────────────────────────── */

type CardBase = { cardRef: (el: HTMLDivElement | null) => void; style: React.CSSProperties }

const Who = ({ p, at, children }: { p: Person; at: number; children?: ReactNode }) => (
  <div className={styles.who}>
    <Avatar size="m" variant={p.src ? 'picture' : 'letters'} src={p.src} initials={p.initials} alt={p.name} />
    <div className={styles.whoText}>
      <span className={styles.name}>{p.name}</span>
      <span className={styles.time}>{stamp(at)}</span>
    </div>
    {children && <div className={styles.headActions} onClick={e => e.stopPropagation()}>{children}</div>}
  </div>
)

function DraftCard({ cardRef, style, quote, kind, onCancel, onPost }: CardBase & {
  quote: string; kind: DraftKind; onCancel: () => void; onPost: (text: string, suggestion?: string) => void
}) {
  const suggest = kind === 'suggest'
  const [text, setText] = useState('')
  const [replacement, setReplacement] = useState(quote)
  const ready = suggest ? replacement.trim() !== '' && replacement.trim() !== quote : text.trim() !== ''
  const submit = () => { if (ready) onPost(text.trim(), suggest ? replacement.trim() : undefined) }
  /* Focus the field once the card has been placed (it is hidden on its first frame). */
  const own = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const id = requestAnimationFrame(() => own.current?.querySelector('textarea')?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(id)
  }, [])
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit()
    if (e.key === 'Escape') onCancel()
  }
  return (
    <div ref={el => { own.current = el; cardRef(el) }} style={style} className={[styles.card, styles.cardActive].join(' ')}>
      <Who p={ME} at={Date.now()} />
      {suggest ? (
        <>
          <p className={styles.suggestLine}>Replace: <del className={styles.del}>“{quote}”</del></p>
          <TextArea size="s" rows={2} aria-label="Replace with" placeholder="Replace with…"
            value={replacement} onChange={e => setReplacement(e.target.value)} onKeyDown={keys} />
          <TextArea size="s" rows={1} aria-label="Note" placeholder="Add a note (optional)"
            value={text} onChange={e => setText(e.target.value)} onKeyDown={keys} />
        </>
      ) : (
        <TextArea size="s" rows={1} placeholder="Comment or add others with @" aria-label="Comment"
          value={text} onChange={e => setText(e.target.value)} onKeyDown={keys} />
      )}
      <div className={styles.cardActions}>
        <Button variant="secondary" intent="neutral" size="s" onClick={onCancel}>Cancel</Button>
        <Button variant="primary" size="s" disabled={!ready} onClick={submit}>{suggest ? 'Suggest' : 'Comment'}</Button>
      </div>
    </div>
  )
}

function CommentCard({ cardRef, style, c, active, onFocus, onReply, onResolve, onDecide, onDelete }: CardBase & {
  c: Comment; active: boolean; onFocus: () => void; onReply: (t: string) => void; onResolve: () => void
  onDecide: (o: Outcome) => void; onDelete: () => void
}) {
  const isSuggestion = c.suggestion !== undefined
  const [text, setText] = useState('')
  const send = () => { if (text.trim()) { onReply(text.trim()); setText('') } }
  return (
    <div
      ref={cardRef}
      style={style}
      className={[styles.card, active && styles.cardActive].filter(Boolean).join(' ')}
      onClick={() => { if (!active) onFocus() }}
    >
      <Who p={c.author} at={c.at}>
        {isSuggestion ? (
          <>
            <Tooltip label="Accept suggestion" position="bottom">
              <Button variant="tertiary" intent="neutral" size="s" aria-label="Accept suggestion" className={styles.accept}
                iconOnly={<Icon svg={checkSvg} />} onClick={() => onDecide('accepted')} />
            </Tooltip>
            <Tooltip label="Reject suggestion" position="bottom">
              <Button variant="tertiary" intent="neutral" size="s" aria-label="Reject suggestion"
                iconOnly={<Icon svg={closeSvg} />} onClick={() => onDecide('rejected')} />
            </Tooltip>
          </>
        ) : (
          <Tooltip label="Mark as resolved and hide discussion" position="bottom">
            <Button variant="tertiary" intent="neutral" size="s" aria-label="Resolve comment" className={styles.accept}
              iconOnly={<Icon svg={checkSvg} />} onClick={onResolve} />
          </Tooltip>
        )}
        <ActionMenu
          size="s"
          ariaLabel="More options"
          items={[{ key: 'delete', label: 'Delete', icon: trashSvg, danger: true, onSelect: onDelete }]}
        />
      </Who>
      {isSuggestion && (
        <p className={styles.suggestLine}>
          Replace: <del className={styles.del}>“{c.quote}”</del> with <ins className={styles.ins}>“{c.suggestion}”</ins>
        </p>
      )}
      {c.text && <p className={styles.text}>{c.text}</p>}
      {c.replies.map(r => (
        <div key={r.id} className={styles.reply}>
          <Who p={r.author} at={r.at} />
          <p className={styles.text}>{r.text}</p>
        </div>
      ))}
      {active && (
        <div className={styles.replyBox} onClick={e => e.stopPropagation()}>
          <TextArea
            size="s"
            rows={1}
            placeholder="Reply or add others with @"
            aria-label="Reply"
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send() }}
          />
          {text.trim() && (
            <div className={styles.cardActions}>
              <Button variant="secondary" intent="neutral" size="s" onClick={() => setText('')}>Cancel</Button>
              <Button variant="primary" size="s" onClick={send}>Reply</Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
