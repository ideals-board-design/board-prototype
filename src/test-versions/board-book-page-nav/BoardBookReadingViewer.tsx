/* BoardBookReadingViewer — Test versions › Version 3 "Reading mode".

   The document takes the whole content area; everything else gets out of the
   way:
     • top bar — table of content toggle · document dropdown (as in V2) |
       search · download · Ask AI
     • floating control bar (bottom) — prev doc · prev · page / total · next ·
       next doc | zoom out ·
       % · zoom in | fit width · focus mode | highlight · comment. Always visible.
       Phone (<768px): zoom, fit, focus and annotations fold into a dots
       "Document tools" button at the end of the bar, which opens the same
       bottom sheet as Version 2 (DocumentToolsSheet) — Zoom − % +, Fit to
       width, Fit to page, Actual size, Fullscreen | Highlight, Add comment.
       Previous / next document (‹‹ ››) flank the page arrows
     • agenda (table of contents) panel on the left — the same resizable
       panel as V1 / V2, closed by default so the document has the room
     • keyboard — ← / → turn pages, Esc leaves focus mode (document only,
       full screen; turned on from the bottom bar)
   Pages are laid out continuously (PageStack), as in V1 and V2.

   Version 4 (toolsIn="top", based on Figma 32290-235596) is this viewer with
   the annotation tools (highlight · comment) moved into the top bar, before
   Search · Download · Ask AI; the bottom bar keeps page / document navigation,
   zoom, fit width and focus mode. On phones it uses the Version 3 layout
   (dots "Document tools").

   Version 5 (toolsIn="cards") follows a document-viewer layout with floating
   side cards: top bar — agenda toggle · document dropdown | ‹ document N of
   M › · Download; left bottom card — page [N] / total, zoom in,
   zoom % (opens a zoom menu: input, Fit to page, Fit to width, 50–200%),
   zoom out, fullscreen; right top card — Search, Ask AI, Highlight, Comment.
   Phones use the Version 3 layout.

   Version 6 (toolsIn="single", based on Figma 32301-237198 / 32301-237141)
   puts every tool in one top bar, with no bottom bar: agenda toggle ·
   document dropdown (hidden while the agenda is open — the agenda lists the
   documents) | prev doc · prev · page / total · next · next doc | zoom out ·
   % · zoom in | fit width · focus mode | comment · drawing · highlight |
   search · download · Ask AI. The top bar stays in focus mode, since it holds
   the way back. The agenda, Search and Ask AI buttons have no pressed state
   while their panel is open (the open panel is the feedback); the full-screen
   button is a toggle — its icon switches to
   collapse while on (as in the product). Page and document arrows loop (previous on the first goes to
   the last, next on the last to the first) instead of disabling. Below 1024px (tablet portrait and phones, Figma 31900-61657)
   an "Agenda | Board book" segment control switches between the agenda, full
   width, and the document with its toolbar: zoom in · zoom out · fit width ·
   focus | draw · highlight · comment · download · search · Ask AI. Picking a
   document in the agenda opens it in the Board book segment. */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../../components/Button/Button'
import { Tooltip } from '../../components/Tooltip/Tooltip'
import { SegmentControl } from '../../components/SegmentControl/SegmentControl'
import { actions } from '../../icons/actions'
import { arrows } from '../../icons/arrows'
import { communication } from '../../icons/communication'
import { fileFormat } from '../../icons/fileFormat'
import { custom } from '../../icons/custom'
import { functional } from '../../icons/functional'
import {
  MOCK_BOARD_BOOK,
  docAtPage,
  firstDocOfItem,
  flatDocByName,
  type BoardBook,
  type BoardBookDoc,
  type BoardBookItem,
  type FlatDoc,
} from '../../meeting/BoardBook/boardBookData'
import { AiPanel, CompactNav, PdfPage, SearchPanel, TocPanel, stripExtension, type TocVariant } from './BoardBookPageNavViewer'
import { PageStack, pageAtScroll, scrollToPage, type CommentPin } from './PageStack'
import { useTocAutoCollapse } from './useTocAutoCollapse'
import { DocumentToolsSheet } from './DocumentToolsSheet'
import { Q4_PAGE_RATIO } from './q4BoardPack'
import styles from './BoardBookReadingViewer.module.css'

/** Version 6 viewer widths: from SINGLE_BAR_FULL the whole bar fits; between
    SINGLE_BAR_MIN and it, view and annotation tools fold into two dropdowns
    (Figma 32353-31685); below SINGLE_BAR_MIN they fold into the dots sheet. */
const SINGLE_BAR_FULL = 920
const SINGLE_BAR_MIN = 700

const icon = (set: { name: string; svg: string }[], name: string) =>
  set.find(i => i.name === name)!.svg

const tocOpenSvg    = icon(actions, 'sidebar-opened')
const tocClosedSvg  = icon(actions, 'sidebar-closed')
const prevSvg       = icon(arrows, 'angle-left-b')
const nextSvg       = icon(arrows, 'angle-right-b')
/* Version 6 page arrows: the smaller DS fill chevrons (7×12). */
const prevFillSvg   = icon(arrows, 'angle-left-fill')
const nextFillSvg   = icon(arrows, 'angle-right-fill')
/* Document stepping = skip icons (|< and >|), distinct from the page chevrons. */
const prevDocSvg    = icon(custom, 'skip-previous')
const nextDocSvg    = icon(custom, 'skip-next')
const zoomInSvg     = icon(actions, 'zoom-in')
const zoomOutSvg    = icon(actions, 'zoom-out')
const fitWidthSvg   = icon(actions, 'with-width')
const highlightSvg  = icon(actions, 'hightlight')
const drawingSvg    = icon(actions, 'drawing')
const commentSvg    = icon(communication, 'comment')
const searchSvg     = icon(actions, 'search')
const downloadSvg   = icon(actions, 'download-alt')
const aiSvg         = icon(actions, 'sparkles')
const focusSvg      = icon(arrows, 'arrow-resize-diagonal')
const fitPageSvg    = icon(actions, 'fit-page')
const actualSizeSvg = icon(arrows, 'arrow-resize-back-diagonal')
const toolsSvg      = icon(functional, 'ellipsis-h')
const ANNOT_ICON = { comment: commentSvg, draw: drawingSvg, highlight: highlightSvg } as const
const ANNOT_LABEL = { comment: 'Comment', draw: 'Draw', highlight: 'Highlight' } as const
const chevronUpSvg  = icon(arrows, 'angle-up-fill')
const chevronDownSvg = icon(arrows, 'angle-down-fill')

const FORMAT_ICON: Record<BoardBookDoc['sourceFormat'], string> = {
  pdf:  icon(fileFormat, 'format-pdf'),
  word: icon(fileFormat, 'format-word'),
  xlsx: icon(fileFormat, 'format-xlsx'),
  ppt:  icon(fileFormat, 'format-ppt'),
  txt:  icon(fileFormat, 'format-txt'),
}

const Ico = ({ svg }: { svg: string }) => (
  <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: svg }} />
)

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches,
  )
  useEffect(() => {
    const mql = window.matchMedia(query)
    const onChange = () => setMatches(mql.matches)
    onChange()
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [query])
  return matches
}

const ZOOM_MIN = 25
const ZOOM_MAX = 200
const ZOOM_STEP = 10
/** Sheet width at 100% and the page aspect ratio (US Letter, as the pack). */
const PAGE_WIDTH = 635
const TOC_MIN = 460
const TOC_MAX = 640

type Fit = 'none' | 'width' | 'page'
type Tool = 'none' | 'highlight' | 'comment' | 'draw'
type RightPanel = null | 'search' | 'ai'

export interface BoardBookReadingViewerProps {
  book?: BoardBook
  /** Rendered image of a global page (real PDF); falls back to the mock sheet. */
  pageImage?: (page: number) => string | undefined
  /** Where the tools live on desktop: in the bottom bar (Version 3, default),
      annotations in the top bar (Version 4), floating side cards (Version 5),
      or everything in one top bar (Version 6). */
  toolsIn?: 'bar' | 'top' | 'cards' | 'single'
  /** Open this document first — a name picked from the agenda (main prototype). */
  initialDocName?: string | null
  /** Version 1: the document dropdown has no border (feedback: lighter element). */
  borderlessDocSelect?: boolean
  /** Version 2 (on top of Version 1): Search · Ask AI · annotations move into a
      floating vertical card at the top right of the document; the top bar
      keeps a labelled Download button after the view options. */
  railTools?: boolean
  /** Agenda panel spacing variant: tc1 (default), tc2 (tighter inside, looser
      between items), tc3 (grouped cards). */
  tocVariant?: TocVariant
}

/* Toolbar selector: no file extension; names over the limit are cut in the middle
   (the ellipsis counts as one character). 16 with the drawer open, 35 closed. */
function truncateMiddle(name: string, max: number): string {
  if (name.length <= max) return name
  const keep = max - 1
  const head = Math.ceil(keep / 2)
  const tail = Math.floor(keep / 2)
  return `${name.slice(0, head).trimEnd()}…${name.slice(name.length - tail).trimStart()}`
}

export default function BoardBookReadingViewer({ book = MOCK_BOARD_BOOK, pageImage, toolsIn = 'bar', initialDocName = null, borderlessDocSelect = false, railTools = false, tocVariant = 'tc1' }: BoardBookReadingViewerProps) {
  const isNarrow = useMediaQuery('(max-width: 767px)')
  /* Version 4 on tablet / desktop: annotations in the top bar. */
  const toolsTop = toolsIn === 'top' && !isNarrow
  /* Version 5 on tablet / desktop: floating side cards instead of the bar. */
  const cards = toolsIn === 'cards' && !isNarrow
  /* Version 6 on tablet / desktop: one top bar, no bottom bar. */
  /* Version 6 below 1024px: Agenda | Board book segments instead of panels. */
  const isTabletDown = useMediaQuery('(max-width: 1023px)')
  const segmented = toolsIn === 'single' && isTabletDown
  const [segView, setSegView] = useState<'agenda' | 'book'>('agenda')
  /* Version 6 phones (< 640px): their own bar — pages · Search · Ask AI · dots;
     the dots open the bottom Document tools sheet (Figma breakpoints). */
  const isMobile = useMediaQuery('(max-width: 639px)')
  const mobileBar = toolsIn === 'single' && isMobile
  /* The one-bar layout — desktop, laptop and (inside the Board book segment)
     tablets. */
  const single = toolsIn === 'single' && !isMobile
  /* Version 2: floating tool rail instead of the right half of the top bar. */
  const rail = railTools && single
  /* Version 6 when the viewer is too narrow for the whole bar: zoom, fit /
     focus and annotations fold into the dots "Document tools" button, as on
     phones in the other versions. */
  const mainRef = useRef<HTMLDivElement>(null)
  const [mainWidth, setMainWidth] = useState(0)
  useLayoutEffect(() => {
    const el = mainRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setMainWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  /* "For tablets": tablets always, laptops when the viewer is < 700px. */
  const singleCompact = single && (segmented || (mainWidth > 0 && mainWidth < SINGLE_BAR_MIN))
  const singleGrouped = single && !singleCompact && mainWidth >= SINGLE_BAR_MIN && mainWidth < SINGLE_BAR_FULL
  /* Version 6 bar: which tool dropdown is open (view options, annotations, or
     the dots Document tools menu). */
  const [toolMenu, setToolMenu] = useState<null | 'view' | 'annotate' | 'tools'>(null)
  const toolMenuRef = useRef<HTMLDivElement>(null)
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false)
  const zoomMenuRef = useRef<HTMLDivElement>(null)
  const [zoomDraft, setZoomDraft] = useState('')

  const [page, setPage] = useState(1)
  const [zoom, setZoom] = useState(100)
  const [fit, setFit] = useState<Fit>('none')
  const [tool, setTool] = useState<Tool>('none')
  /* Last annotation tool picked — the Version 6 split toggle button shows and
     toggles it (Google Docs style); the chevron next to it picks another. */
  const [lastAnnot, setLastAnnot] = useState<Exclude<Tool, 'none'>>('comment')
  const [comments, setComments] = useState<CommentPin[]>([])
  const [rightPanel, setRightPanel] = useState<RightPanel>(null)
  const [tocOpen, setTocOpen] = useState(false)
  const [tocWidth, setTocWidth] = useState(TOC_MIN)
  const [navPopoverOpen, setNavPopoverOpen] = useState(false)
  const [focus, setFocus] = useState(false)
  const [toolsOpen, setToolsOpen] = useState(false)
  /* Small desktop: a side panel collapses the agenda so the page stays readable. */
  const markTocManual = useTocAutoCollapse(rightPanel !== null, setTocOpen, () => setRightPanel(null))
  /* Scroll box content size — drives fit width / fit page. */
  const [box, setBox] = useState({ w: 0, h: 0 })

  const scrollRef = useRef<HTMLDivElement>(null)
  const commentSeq = useRef(0)
  const pageRef = useRef(page); pageRef.current = page

  const clampPage = useCallback(
    (p: number) => Math.min(book.totalPages, Math.max(1, p)),
    [book.totalPages],
  )
  const goToPage = useCallback((p: number) => {
    const next = clampPage(p)
    if (next === pageRef.current) { scrollToPage(scrollRef.current, next); return }
    setPage(next)
    pendingScroll.current = next // scrolled to once its document has rendered
  }, [clampPage])
  /* Navigation may switch the rendered document (PageStack shows one document
     at a time), so the scroll happens after the commit, not in the click. */
  const pendingScroll = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (pendingScroll.current === null) return
    scrollToPage(scrollRef.current, pendingScroll.current)
    pendingScroll.current = null
  }, [page])

  const current = useMemo(() => docAtPage(book, page), [book, page])
  /* Document-level navigation — the only way across a document boundary
     besides "next page" on the last page (the document itself can't carry it). */
  const prevDoc = current ? book.flatDocs[current.index - 1] : undefined
  const nextDoc = current ? book.flatDocs[current.index + 1] : undefined
  /* Version 6 loops instead of disabling at the ends: previous from the first
     document / page goes to the last, next from the last goes to the first. */
  const loopNav = toolsIn === 'single'
  const prevDocLoop = prevDoc ?? (loopNav ? book.flatDocs[book.flatDocs.length - 1] : undefined)
  const nextDocLoop = nextDoc ?? (loopNav ? book.flatDocs[0] : undefined)
  const prevPageLoop = page > 1 ? page - 1 : book.totalPages
  const nextPageLoop = page < book.totalPages ? page + 1 : 1

  /* ── Sheet width: fixed zoom, fit width or fit page (from the box size). ── */
  const [ratioW, ratioH] = Q4_PAGE_RATIO.split('/').map(Number)
  const sheetWidth =
    fit === 'width' ? box.w
      : fit === 'page' ? Math.min(box.w, box.h * (ratioW / ratioH))
      : Math.min(box.w, PAGE_WIDTH) * (zoom / 100)
  /* % is relative to the page's 100% width — 635px, or the screen width when
     that is narrower (phones) — so 100% never reads as "54%" on a phone and
     zoom steps always move in the expected direction. */
  const baseWidth = Math.min(box.w, PAGE_WIDTH) || PAGE_WIDTH
  const zoomPct = Math.round((sheetWidth / baseWidth) * 100) || zoom

  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const measure = () => {
      const cs = getComputedStyle(el)
      const w = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
      const h = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
      setBox(prev => (prev.w === w && prev.h === h ? prev : { w, h }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  /* Keep the current page anchored whenever the sheets resize. */
  useLayoutEffect(() => {
    scrollToPage(scrollRef.current, pageRef.current)
  }, [sheetWidth, focus, tocOpen, tocWidth])

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault()
    const startX = e.clientX
    const startW = tocWidth
    const onMove = (ev: PointerEvent) =>
      setTocWidth(Math.min(TOC_MAX, Math.max(TOC_MIN, startW + (ev.clientX - startX))))
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  /* Reading progress per DOCUMENT (not the whole board book): how far down the
     open document the reader has seen, 0–1. Only ever grows, so scrolling back
     up keeps what was already read; each document keeps its own value. */
  const [readByDoc, setReadByDoc] = useState<Record<string, number>>({})
  const currentDocId = current?.doc.id
  const fitTimer = useRef<number>(undefined)
  const recordRead = useCallback(() => {
    const el = scrollRef.current
    if (!el || !currentDocId || el.scrollHeight <= 0) return
    /* 0 at the top of the document, 1 once its end has been reached. A document
       that fits without scrolling is fully seen, but only once its pages have
       laid out (before that scrollHeight equals clientHeight). */
    const room = el.scrollHeight - el.clientHeight
    if (room <= 1) {
      /* Looks non-scrollable — confirm after the pages have had time to load
         (a document that is still laying out briefly reports no overflow). */
      window.clearTimeout(fitTimer.current)
      fitTimer.current = window.setTimeout(() => {
        const box = scrollRef.current
        if (!box || box.scrollHeight - box.clientHeight > 1) return
        setReadByDoc(prev => (prev[currentDocId] === 1 ? prev : { ...prev, [currentDocId]: 1 }))
      }, 600)
      return
    }
    window.clearTimeout(fitTimer.current)
    const seen = Math.min(1, el.scrollTop / room)
    setReadByDoc(prev => (seen > (prev[currentDocId] ?? 0) ? { ...prev, [currentDocId]: seen } : prev))
  }, [currentDocId])
  useEffect(() => () => window.clearTimeout(fitTimer.current), [])
  /* A newly opened document (or a zoom / fit change) counts what is visible
     right away, before any scroll event. */
  useEffect(() => { recordRead() }, [recordRead, zoom, fit, box.w, box.h])

  const onCanvasScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    const p = pageAtScroll(el)
    if (p && p !== pageRef.current) setPage(p)
    recordRead()
  }

  /* ── Keyboard: ← / → pages, Esc leaves focus mode. ─────────────────────── */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement
      if (el && (['INPUT', 'TEXTAREA'].includes(el.tagName) || (el as HTMLElement).isContentEditable)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); goToPage(pageRef.current + 1) }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); goToPage(pageRef.current - 1) }
      else if (e.key === 'Escape') setFocus(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goToPage])

  const zoomBy = (delta: number) => {
    setFit('none')
    setZoom(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(zoomPct / ZOOM_STEP) * ZOOM_STEP + delta)))
  }
  const toggleFit = (f: Exclude<Fit, 'none'>) => setFit(prev => (prev === f ? 'none' : f))
  const toggleTool = (t: Exclude<Tool, 'none'>) => { setLastAnnot(t); setTool(prev => (prev === t ? 'none' : t)) }
  const pickTool = (t: Exclude<Tool, 'none'>) => { setLastAnnot(t); setTool(t) }
  const toggleRightPanel = (p: Exclude<RightPanel, null>) =>
    setRightPanel(prev => (prev === p ? null : p))

  const selectDoc = (fd: FlatDoc) => { goToPage(fd.startPage); setNavPopoverOpen(false); setSegView('book') }
  const selectItem = (item: BoardBookItem) => {
    const fd = firstDocOfItem(book, item.id)
    if (fd) selectDoc(fd)
  }

  /* Opened from the agenda: jump to that document (Board book segment on
     tablets / phones). */
  useEffect(() => {
    if (!initialDocName) return
    const fd = flatDocByName(book, initialDocName)
    if (fd) { goToPage(fd.startPage); setSegView('book') }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDocName, book])

  useEffect(() => {
    if (!zoomMenuOpen) return
    const onDown = (e: MouseEvent) => { if (!zoomMenuRef.current?.contains(e.target as Node)) setZoomMenuOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setZoomMenuOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [zoomMenuOpen])
  useEffect(() => {
    if (!toolMenu) return
    const onDown = (e: MouseEvent) => { if (!toolMenuRef.current?.contains(e.target as Node)) setToolMenu(null) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setToolMenu(null) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [toolMenu])
  useEffect(() => { setToolMenu(null) }, [singleGrouped, singleCompact])

  const setZoomTo = (pct: number) => { setFit('none'); setZoom(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, pct))); setZoomMenuOpen(false) }
  const applyZoomDraft = () => { const n = parseInt(zoomDraft.match(/\d+/)?.[0] ?? '', 10); if (n) setZoomTo(n) }

  const barBtn = (label: string, svg: string, onClick: () => void, opts: { active?: boolean; disabled?: boolean; tip?: 'top' | 'bottom' | 'left' | 'right' } = {}) => (
    <Tooltip label={label} position={opts.tip ?? 'top'}>
      <Button
        variant="tertiary" intent="neutral" size="m"
        aria-pressed={opts.active}
        data-state={opts.active ? 'active' : undefined}
        disabled={opts.disabled}
        iconOnly={<Ico svg={svg} />}
        onClick={onClick}
        aria-label={label}
      />
    </Tooltip>
  )

  /* Version 6 grouped bar: icon + chevron button that opens a tool dropdown. */
  const menuBtn = (key: 'view' | 'annotate', label: string, svg: string, active: boolean) => (
    <Tooltip label={label} position="bottom">
      <Button
        variant="tertiary" intent="neutral" size="m"
        aria-haspopup="menu"
        aria-expanded={toolMenu === key}
        aria-label={label}
        data-state={active || toolMenu === key ? 'active' : undefined}
        iconLeft={<Ico svg={svg} />}
        iconRight={<Ico svg={toolMenu === key ? chevronUpSvg : chevronDownSvg} />}
        onClick={() => setToolMenu(m => (m === key ? null : key))}
      />
    </Tooltip>
  )
  const menuRow = (label: string, svg: string, selected: boolean, onPick: () => void) => (
    <button type="button" role="menuitemcheckbox" aria-checked={selected}
      className={[styles.zoomMenuRow, selected ? styles.zoomMenuRowSelected : ''].join(' ')}
      onClick={() => { onPick(); setToolMenu(null) }}>
      <span className={styles.zoomMenuIcon} aria-hidden="true"><Ico svg={svg} /></span>{label}
    </button>
  )

  return (
    <div className={[styles.viewer, focus ? styles.focus : '', segmented ? styles.segmented : ''].filter(Boolean).join(' ')}>
      {/* ── Version 6 below 1024px: Agenda | Board book segments ─────────── */}
      {segmented && !focus && (
        <>
          <div className={styles.segBar}>
            <SegmentControl
              size="s"
              items={[{ id: 'agenda', label: 'Agenda' }, { id: 'book', label: 'Board book' }]}
              value={segView}
              onChange={id => setSegView(id as 'agenda' | 'book')}
            />
          </div>
          {segView === 'agenda' && (
            <nav className={styles.segToc} aria-label="Board book contents">
              <TocPanel variant={tocVariant} book={book} currentDocId={current?.doc.id} onSelectItem={selectItem} onSelectDoc={selectDoc} onAskAi={() => setRightPanel('ai')} />
            </nav>
          )}
        </>
      )}

      {/* ── Agenda (table of contents) panel — hidden in focus mode ─────── */}
      {tocOpen && !focus && !segmented && (
        <>
          <nav className={styles.toc} style={{ width: tocWidth }} aria-label="Board book contents">
            <TocPanel variant={tocVariant} book={book} currentDocId={current?.doc.id} onSelectItem={selectItem} onSelectDoc={selectDoc} onAskAi={() => setRightPanel('ai')} />
          </nav>
          <div className={styles.resizer} role="separator" aria-orientation="vertical"
            aria-label="Resize contents panel" onPointerDown={startResize} />
        </>
      )}

      <div ref={mainRef} className={[styles.main, segmented && segView === 'agenda' && !focus ? styles.segHidden : ''].filter(Boolean).join(' ')}>
        {/* ── Version 6 phones: pages · Search · Ask AI · dots ─────────────── */}
        {mobileBar && (
          <div className={[styles.topBar, styles.topBarSegmented].join(' ')} role="toolbar" aria-label="Document tools">
            <div className={styles.barGroup}>
              {barBtn(prevDocLoop ? `Previous document: ${prevDocLoop.doc.name}` : 'Previous document', prevDocSvg,
                () => prevDocLoop && goToPage(prevDocLoop.startPage), { disabled: !prevDocLoop, tip: 'bottom' })}
              {barBtn('Previous page', prevFillSvg, () => goToPage(prevPageLoop), { tip: 'bottom' })}
              <div className={styles.pageCount}>
                <input
                  className={styles.pageInput}
                  type="text"
                  inputMode="numeric"
                  value={page}
                  aria-label="Current page"
                  onChange={e => { const n = Number(e.target.value.replace(/\D/g, '')); if (n) goToPage(n) }}
                />
                <span className={styles.pageTotal}>/ {book.totalPages}</span>
              </div>
              {barBtn('Next page', nextFillSvg, () => goToPage(nextPageLoop), { tip: 'bottom' })}
              {barBtn(nextDocLoop ? `Next document: ${nextDocLoop.doc.name}` : 'Next document', nextDocSvg,
                () => nextDocLoop && goToPage(nextDocLoop.startPage), { disabled: !nextDocLoop, tip: 'bottom' })}
            </div>
            <div className={styles.barGroup}>
              {barBtn('Search', searchSvg, () => toggleRightPanel('search'), { tip: 'bottom' })}
              {barBtn('Ask AI', aiSvg, () => toggleRightPanel('ai'), { tip: 'bottom' })}
              {barBtn('Document tools', toolsSvg, () => setToolsOpen(true), { active: toolsOpen, tip: 'bottom' })}
            </div>
          </div>
        )}

        {/* ── Top bar (hidden in focus mode) ────────────────────────────── */}
        {!mobileBar && (!focus || single) && (
          <div className={[styles.topBar, single ? styles.topBarSingle : ''].filter(Boolean).join(' ')}>
            {/* Version 6: agenda toggle + document dropdown form the left column
                of its three-column bar; elsewhere the wrapper is display: contents. */}
            <div className={single ? styles.singleLeft : styles.contents}>
            {!focus && !segmented && (
            <Tooltip label={tocOpen ? 'Hide contents' : 'Show contents'} position="bottom">
              <Button
                variant="tertiary" intent="neutral" size="m"
                aria-pressed={single ? undefined : tocOpen}
                aria-expanded={single ? tocOpen : undefined}
                data-state={tocOpen && !single ? 'active' : undefined}
                iconOnly={<Ico svg={tocOpen ? tocOpenSvg : tocClosedSvg} />}
                onClick={() => { markTocManual(!tocOpen); setTocOpen(o => !o) }}
                aria-label={tocOpen ? 'Hide contents' : 'Show contents'}
              />
            </Tooltip>
            )}

            {/* The agenda lists the documents, so the dropdown is hidden while
                it is open in the narrow (For tablets) laptop bar. */}
            {!(single && (focus || (singleCompact && !segmented && tocOpen))) && (
            <div className={[styles.docSelectWrap, borderlessDocSelect ? styles.docSelectWrapHug : ''].filter(Boolean).join(' ')}>
              <button
                type="button"
                className={[styles.docSelect, borderlessDocSelect ? styles.docSelectBorderless : ''].filter(Boolean).join(' ')}
                onClick={() => setNavPopoverOpen(o => !o)}
                aria-haspopup="menu"
                aria-expanded={navPopoverOpen}
              >
                {current && <span className={styles.docSelectIcon} aria-hidden="true"><Ico svg={FORMAT_ICON[current.doc.sourceFormat]} /></span>}
                <span className={styles.docSelectNameWrap}>
                  <span className={styles.docSelectName} title={current?.doc.name}>{current ? truncateMiddle(stripExtension(current.doc.name), tocOpen && !single ? 16 : 35) : ''}</span>
                  {/* Reading progress of THIS document (Figma 33424-221067): a 2px track
                      as wide as the name — short names hug, long ones stop at the cap. */}
                  {borderlessDocSelect && current && (
                    <span className={styles.readTrack} aria-hidden="true">
                      <span className={styles.readFill} style={{ width: `${Math.round((readByDoc[current.doc.id] ?? 0) * 100)}%` }} />
                    </span>
                  )}
                </span>
                <span className={styles.docSelectChevron} aria-hidden="true"><Ico svg={navPopoverOpen ? chevronUpSvg : chevronDownSvg} /></span>
              </button>
              {navPopoverOpen && (
                <>
                  <div className={styles.popoverScrim} onClick={() => setNavPopoverOpen(false)} aria-hidden="true" />
                  <div className={styles.navPopover} role="menu" aria-label="Board book contents">
                    <CompactNav book={book} currentDocId={current?.doc.id} onSelectItem={selectItem} onSelectDoc={selectDoc} />
                  </div>
                </>
              )}
            </div>
            )}
            </div>

            {single ? (
              /* Version 6 — page navigation centred; the other tool groups
                 aligned right, split by space (not dividers): view options ·
                 annotations · search · download · Ask AI. Narrower, view and
                 annotation tools fold into dropdowns (Figma 32353-31685),
                 then into the dots sheet. */
              <>
                <div className={styles.barGroup}>
                  {barBtn(prevDocLoop ? `Previous document: ${prevDocLoop.doc.name}` : 'Previous document', prevDocSvg,
                    () => prevDocLoop && goToPage(prevDocLoop.startPage), { disabled: !prevDocLoop, tip: 'bottom' })}
                  {barBtn('Previous page', prevFillSvg, () => goToPage(prevPageLoop), { tip: 'bottom' })}
                  <div className={styles.pageCount}>
                    <input
                      className={styles.pageInput}
                      type="text"
                      inputMode="numeric"
                      value={page}
                      aria-label="Current page"
                      onChange={e => { const n = Number(e.target.value.replace(/\D/g, '')); if (n) goToPage(n) }}
                    />
                    <span className={styles.pageTotal}>/ {book.totalPages}</span>
                  </div>
                  {barBtn('Next page', nextFillSvg, () => goToPage(nextPageLoop), { tip: 'bottom' })}
                  {barBtn(nextDocLoop ? `Next document: ${nextDocLoop.doc.name}` : 'Next document', nextDocSvg,
                    () => nextDocLoop && goToPage(nextDocLoop.startPage), { disabled: !nextDocLoop, tip: 'bottom' })}
                </div>
              <div className={styles.singleActions} ref={toolMenuRef}>
                <div className={styles.barGroup}>
                  {singleGrouped ? (
                    <div className={styles.toolMenuWrap}>
                      {menuBtn('view', 'View options', fit === 'page' ? fitPageSvg : fitWidthSvg, fit !== 'none' || zoomPct !== 100 || focus)}
                      {toolMenu === 'view' && (
                        <div className={styles.toolMenu} role="menu" aria-label="View options">
                          <div className={styles.toolMenuZoom} role="group" aria-label="Zoom">
                            <span className={styles.toolMenuLabel}>Zoom</span>
                            {barBtn('Zoom out', zoomOutSvg, () => zoomBy(-ZOOM_STEP), { disabled: zoomPct <= ZOOM_MIN, tip: 'bottom' })}
                            {barBtn('Zoom in', zoomInSvg, () => zoomBy(ZOOM_STEP), { disabled: zoomPct >= ZOOM_MAX, tip: 'bottom' })}
                          </div>
                          <span className={styles.zoomMenuDivider} aria-hidden="true" />
                          {menuRow('Fit to width', fitWidthSvg, fit === 'width', () => setFit('width'))}
                          {menuRow('Fit to page', fitPageSvg, fit === 'page', () => setFit('page'))}
                          {menuRow('Actual size (100%)', actualSizeSvg, fit === 'none' && zoom === 100, () => { setFit('none'); setZoom(100) })}
                          <span className={styles.zoomMenuDivider} aria-hidden="true" />
                          {menuRow(focus ? 'Exit full screen' : 'Full screen', focus ? actualSizeSvg : focusSvg, focus, () => setFocus(f => !f))}
                        </div>
                      )}
                    </div>
                  ) : singleCompact ? (
                    /* For tablets: the dots open one menu with view options and
                       annotation tools (Figma breakpoints, Document tools open). */
                    <div className={styles.toolMenuWrap}>
                      <Tooltip label="Document tools" position="bottom">
                        <Button
                          variant="tertiary" intent="neutral" size="m"
                          aria-haspopup="menu"
                          aria-expanded={toolMenu === 'tools'}
                          aria-label="Document tools"
                          data-state={toolMenu === 'tools' ? 'active' : undefined}
                          iconOnly={<Ico svg={toolsSvg} />}
                          onClick={() => setToolMenu(m => (m === 'tools' ? null : 'tools'))}
                        />
                      </Tooltip>
                      {toolMenu === 'tools' && (
                        <div className={[styles.toolMenu, styles.toolMenuEnd].join(' ')} role="menu" aria-label="Document tools">
                          <div className={styles.toolMenuZoom} role="group" aria-label="Zoom">
                            <span className={styles.toolMenuLabel}>Zoom</span>
                            {barBtn('Zoom out', zoomOutSvg, () => zoomBy(-ZOOM_STEP), { disabled: zoomPct <= ZOOM_MIN, tip: 'bottom' })}
                            {barBtn('Zoom in', zoomInSvg, () => zoomBy(ZOOM_STEP), { disabled: zoomPct >= ZOOM_MAX, tip: 'bottom' })}
                          </div>
                          <span className={styles.zoomMenuDivider} aria-hidden="true" />
                          {menuRow('Fit to width', fitWidthSvg, fit === 'width', () => setFit('width'))}
                          {menuRow('Fit to page', fitPageSvg, fit === 'page', () => setFit('page'))}
                          {menuRow('Actual size (100%)', actualSizeSvg, fit === 'none' && zoom === 100, () => { setFit('none'); setZoom(100) })}
                          {menuRow(focus ? 'Exit full screen' : 'Full screen', focus ? actualSizeSvg : focusSvg, focus, () => setFocus(f => !f))}
                          {!rail && (
                            <>
                              <span className={styles.zoomMenuDivider} aria-hidden="true" />
                              {menuRow('Comment', commentSvg, tool === 'comment', () => toggleTool('comment'))}
                              {menuRow('Draw', drawingSvg, tool === 'draw', () => toggleTool('draw'))}
                              {menuRow('Highlight', highlightSvg, tool === 'highlight', () => toggleTool('highlight'))}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      {barBtn('Zoom out', zoomOutSvg, () => zoomBy(-ZOOM_STEP), { disabled: zoomPct <= ZOOM_MIN, tip: 'bottom' })}
                      {barBtn('Zoom in', zoomInSvg, () => zoomBy(ZOOM_STEP), { disabled: zoomPct >= ZOOM_MAX, tip: 'bottom' })}
                      <span className={styles.groupGap} aria-hidden="true" />
                      {barBtn('Fit width', fitWidthSvg, () => toggleFit('width'), { active: fit === 'width', tip: 'bottom' })}
                      {barBtn(focus ? 'Exit full screen' : 'Full screen', focus ? actualSizeSvg : focusSvg, () => setFocus(f => !f), { tip: 'bottom' })}
                    </>
                  )}
                </div>

                <div className={styles.singleRight}>
                  {rail ? null : singleGrouped ? (
                    <div className={styles.toolMenuWrap}>
                      {/* Split toggle: the button toggles the last-picked tool on / off,
                          the separate chevron opens the list to pick another one. */}
                      <div className={styles.splitBtn}>
                        {barBtn(ANNOT_LABEL[lastAnnot], ANNOT_ICON[lastAnnot], () => toggleTool(lastAnnot), { active: tool === lastAnnot, tip: 'bottom' })}
                        <Tooltip label="Annotation tools" position="bottom">
                          <Button
                            variant="tertiary" intent="neutral" size="m"
                            aria-haspopup="menu"
                            aria-expanded={toolMenu === 'annotate'}
                            aria-label="Annotation tools"
                            data-state={toolMenu === 'annotate' ? 'active' : undefined}
                            iconOnly={<Ico svg={toolMenu === 'annotate' ? chevronUpSvg : chevronDownSvg} />}
                            onClick={() => setToolMenu(m => (m === 'annotate' ? null : 'annotate'))}
                          />
                        </Tooltip>
                      </div>
                      {toolMenu === 'annotate' && (
                        <div className={styles.toolMenu} role="menu" aria-label="Annotation tools">
                          {menuRow('Comment', commentSvg, tool === 'comment', () => pickTool('comment'))}
                          {menuRow('Draw', drawingSvg, tool === 'draw', () => pickTool('draw'))}
                          {menuRow('Highlight', highlightSvg, tool === 'highlight', () => pickTool('highlight'))}
                        </div>
                      )}
                    </div>
                  ) : !singleCompact && (
                    <div className={styles.barGroup}>
                      {barBtn('Comment', commentSvg, () => toggleTool('comment'), { active: tool === 'comment', tip: 'bottom' })}
                      {barBtn('Draw', drawingSvg, () => toggleTool('draw'), { active: tool === 'draw', tip: 'bottom' })}
                      {barBtn('Highlight', highlightSvg, () => toggleTool('highlight'), { active: tool === 'highlight', tip: 'bottom' })}
                    </div>
                  )}
                  {rail ? (
                    <Button variant="tertiary" intent="neutral" size="m" iconLeft={<Ico svg={downloadSvg} />}
                      onClick={() => console.log('download board book')}>
                      Download
                    </Button>
                  ) : (
                  <div className={styles.barGroup}>
                    {barBtn('Search', searchSvg, () => toggleRightPanel('search'), { tip: 'bottom' })}
                    {barBtn('Download', downloadSvg, () => console.log('download board book'), { tip: 'bottom' })}
                    {barBtn('Ask AI', aiSvg, () => toggleRightPanel('ai'), { tip: 'bottom' })}
                  </div>
                  )}
                </div>
              </div>
              </>
            ) : cards ? (
              /* Version 5: ‹ document N of M › | Download */
              <div className={styles.topBarActions}>
                <div className={styles.barGroup}>
                  {barBtn(prevDoc ? `Previous document: ${prevDoc.doc.name}` : 'Previous document', prevSvg,
                    () => prevDoc && goToPage(prevDoc.startPage), { disabled: !prevDoc, tip: 'bottom' })}
                  <span className={styles.docCount}>{(current?.index ?? 0) + 1} of {book.flatDocs.length}</span>
                  {barBtn(nextDoc ? `Next document: ${nextDoc.doc.name}` : 'Next document', nextSvg,
                    () => nextDoc && goToPage(nextDoc.startPage), { disabled: !nextDoc, tip: 'bottom' })}
                </div>
                <span className={styles.barDivider} aria-hidden="true" />
                <Button variant="primary" size="m" iconLeft={<Ico svg={downloadSvg} />}
                  onClick={() => console.log('download board book')}>
                  Download
                </Button>
              </div>
            ) : (
            <div className={styles.topBarActions}>
              {/* Version 4: highlight · comment | search · download · Ask AI */}
              {toolsTop && (
                <>
                  <div className={styles.barGroup}>
                    {barBtn('Highlight', highlightSvg, () => toggleTool('highlight'), { active: tool === 'highlight', tip: 'bottom' })}
                    {barBtn('Comment', commentSvg, () => toggleTool('comment'), { active: tool === 'comment', tip: 'bottom' })}
                  </div>
                  <span className={styles.barDivider} aria-hidden="true" />
                </>
              )}
              <Tooltip label="Search" position="bottom">
                <Button variant="tertiary" intent="neutral" size="m"
                  aria-pressed={rightPanel === 'search'}
                  data-state={rightPanel === 'search' ? 'active' : undefined}
                  iconOnly={<Ico svg={searchSvg} />}
                  onClick={() => toggleRightPanel('search')} aria-label="Search the board book" />
              </Tooltip>
              <Tooltip label="Download" position="bottom">
                <Button variant="tertiary" intent="neutral" size="m" iconOnly={<Ico svg={downloadSvg} />}
                  onClick={() => console.log('download board book')} aria-label="Download" />
              </Tooltip>
              <Tooltip label="Ask AI" position="bottom">
                <Button variant="tertiary" intent="neutral" size="m"
                  aria-pressed={rightPanel === 'ai'}
                  data-state={rightPanel === 'ai' ? 'active' : undefined}
                  iconOnly={<Ico svg={aiSvg} />}
                  onClick={() => toggleRightPanel('ai')} aria-label="Ask AI" />
              </Tooltip>
            </div>
            )}
          </div>
        )}

        {/* ── Canvas ────────────────────────────────────────────────────── */}
        <div className={styles.canvasArea}>
          <div ref={scrollRef} className={[styles.canvasScroll, cards ? styles.canvasScrollCards : ''].filter(Boolean).join(' ')} onScroll={onCanvasScroll}>
            <PageStack
              book={book}
              page={page}
              style={{ width: sheetWidth || undefined }}
              cursorClassName={
                tool === 'comment' ? styles.pageCommenting
                  : tool === 'highlight' || tool === 'draw' ? styles.pageAnnotating
                  : undefined
              }
              commenting={tool === 'comment'}
              comments={comments}
              onAddComment={pin => setComments(prev => [...prev, { ...pin, id: ++commentSeq.current }])}
              renderPage={(doc, local, global) => (
                <PdfPage doc={doc} localPage={local} globalPage={global} image={pageImage?.(global)} />
              )}
            />
          </div>

          {/* Version 2: floating tool rail — Search · Ask AI | Comment · Draw · Highlight. */}
          {rail && (
            <div className={[styles.sideCard, styles.cardTopRight, styles.railCard].join(' ')} role="toolbar" aria-orientation="vertical" aria-label="Search, AI and annotations">
              <div className={styles.railGroup}>
                {barBtn('Search', searchSvg, () => toggleRightPanel('search'), { active: rightPanel === 'search', tip: 'left' })}
                {barBtn('Ask AI', aiSvg, () => toggleRightPanel('ai'), { active: rightPanel === 'ai', tip: 'left' })}
              </div>
              <div className={styles.railGroup}>
                {barBtn('Comment', commentSvg, () => toggleTool('comment'), { active: tool === 'comment', tip: 'left' })}
                {barBtn('Draw', drawingSvg, () => toggleTool('draw'), { active: tool === 'draw', tip: 'left' })}
                {barBtn('Highlight', highlightSvg, () => toggleTool('highlight'), { active: tool === 'highlight', tip: 'left' })}
              </div>
            </div>
          )}

          {/* Version 5: floating side cards. */}
          {cards && (
            <>
              <div className={[styles.sideCard, styles.cardBottomLeft].join(' ')} role="toolbar" aria-orientation="vertical" aria-label="Page and zoom">
                <input
                  className={styles.pageInput}
                  type="text"
                  inputMode="numeric"
                  value={page}
                  aria-label="Current page"
                  onChange={e => { const n = Number(e.target.value.replace(/\D/g, '')); if (n) goToPage(n) }}
                />
                <span className={styles.cardTotal} aria-label={`of ${book.totalPages} pages`}>{book.totalPages}</span>
                <span className={styles.cardDivider} aria-hidden="true" />
                {barBtn('Zoom in', zoomInSvg, () => zoomBy(ZOOM_STEP), { disabled: zoomPct >= ZOOM_MAX, tip: 'right' })}
                <div className={styles.zoomMenuWrap} ref={zoomMenuRef}>
                  <button type="button" className={[styles.zoomBtn, zoomMenuOpen ? styles.zoomBtnOpen : ''].join(' ')}
                    aria-haspopup="menu" aria-expanded={zoomMenuOpen} aria-label={`Zoom ${zoomPct}% — zoom options`}
                    onClick={() => { setZoomDraft(`${zoomPct}%`); setZoomMenuOpen(o => !o) }}>
                    {zoomPct}%
                  </button>
                  {zoomMenuOpen && (
                    <div className={styles.zoomMenu} role="menu" aria-label="Zoom options">
                      <div className={styles.zoomMenuField}>
                        <input
                          className={styles.zoomMenuInput}
                          value={zoomDraft}
                          aria-label="Zoom percentage"
                          autoFocus
                          onFocus={e => e.currentTarget.select()}
                          onChange={e => setZoomDraft(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') applyZoomDraft() }}
                        />
                      </div>
                      <button type="button" role="menuitemradio" aria-checked={fit === 'page'}
                        className={[styles.zoomMenuRow, fit === 'page' ? styles.zoomMenuRowSelected : ''].join(' ')}
                        onClick={() => { setFit('page'); setZoomMenuOpen(false) }}>
                        <span className={styles.zoomMenuIcon} aria-hidden="true"><Ico svg={fitPageSvg} /></span>Fit to page
                      </button>
                      <button type="button" role="menuitemradio" aria-checked={fit === 'width'}
                        className={[styles.zoomMenuRow, fit === 'width' ? styles.zoomMenuRowSelected : ''].join(' ')}
                        onClick={() => { setFit('width'); setZoomMenuOpen(false) }}>
                        <span className={styles.zoomMenuIcon} aria-hidden="true"><Ico svg={fitWidthSvg} /></span>Fit to width
                      </button>
                      <span className={styles.zoomMenuDivider} aria-hidden="true" />
                      {[50, 75, 100, 150, 200].map(pct => (
                        <button key={pct} type="button" role="menuitemradio" aria-checked={fit === 'none' && zoomPct === pct}
                          className={[styles.zoomMenuRow, fit === 'none' && zoomPct === pct ? styles.zoomMenuRowSelected : ''].join(' ')}
                          onClick={() => setZoomTo(pct)}>
                          {pct}%
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {barBtn('Zoom out', zoomOutSvg, () => zoomBy(-ZOOM_STEP), { disabled: zoomPct <= ZOOM_MIN, tip: 'right' })}
                <span className={styles.cardDivider} aria-hidden="true" />
                {barBtn('Fullscreen', focusSvg, () => setFocus(f => !f), { active: focus, tip: 'right' })}
              </div>

              <div className={[styles.sideCard, styles.cardTopRight].join(' ')} role="toolbar" aria-orientation="vertical" aria-label="Search, AI and annotations">
                {barBtn('Search', searchSvg, () => toggleRightPanel('search'), { active: rightPanel === 'search', tip: 'left' })}
                {barBtn('Ask AI', aiSvg, () => toggleRightPanel('ai'), { active: rightPanel === 'ai', tip: 'left' })}
                {barBtn('Highlight', highlightSvg, () => toggleTool('highlight'), { active: tool === 'highlight', tip: 'left' })}
                {barBtn('Comment', commentSvg, () => toggleTool('comment'), { active: tool === 'comment', tip: 'left' })}
              </div>
            </>
          )}

          {/* Floating control bar — always visible (not in Versions 5 / 6 on desktop). */}
          {!cards && !single && !segmented && (
          <div
            className={styles.controlBar}
            role="toolbar"
            aria-label="Reading controls"
          >
            <div className={styles.barGroup}>
              {barBtn(prevDoc ? `Previous document: ${prevDoc.doc.name}` : 'Previous document', prevDocSvg,
                () => prevDoc && goToPage(prevDoc.startPage), { disabled: !prevDoc })}
              {barBtn('Previous page', prevSvg, () => goToPage(page - 1), { disabled: page <= 1 })}
              <div className={styles.pageCount}>
                <input
                  className={styles.pageInput}
                  type="text"
                  inputMode="numeric"
                  value={page}
                  aria-label="Current page"
                  onChange={e => {
                    const n = Number(e.target.value.replace(/\D/g, ''))
                    if (n) goToPage(n)
                  }}
                />
                <span className={styles.pageTotal}>/ {book.totalPages}</span>
              </div>
              {barBtn('Next page', nextSvg, () => goToPage(page + 1), { disabled: page >= book.totalPages })}
              {barBtn(nextDoc ? `Next document: ${nextDoc.doc.name}` : 'Next document', nextDocSvg,
                () => nextDoc && goToPage(nextDoc.startPage), { disabled: !nextDoc })}
            </div>

            {!isNarrow && (
              <>
                <span className={styles.barDivider} aria-hidden="true" />
                <div className={styles.barGroup}>
                  {barBtn('Zoom out', zoomOutSvg, () => zoomBy(-ZOOM_STEP), { disabled: zoomPct <= ZOOM_MIN })}
                  {barBtn('Zoom in', zoomInSvg, () => zoomBy(ZOOM_STEP), { disabled: zoomPct >= ZOOM_MAX })}
                </div>
              </>
            )}

            <span className={styles.barDivider} aria-hidden="true" />

            {/* Narrow (<768): zoom, fit, focus and annotations fold into the
                dots "Document tools" sheet, so the bar fits a 375px screen.
                Version 4 keeps the annotations in the top bar instead. */}
            {isNarrow ? (
              barBtn('Document tools', toolsSvg, () => setToolsOpen(true), { active: tool !== 'none' })
            ) : (
              <>
                <div className={styles.barGroup}>
                  {barBtn('Fit width', fitWidthSvg, () => toggleFit('width'), { active: fit === 'width' })}
                  {barBtn('Focus mode', focusSvg, () => setFocus(f => !f), { active: focus })}
                </div>
                {!toolsTop && (
                  <>
                    <span className={styles.barDivider} aria-hidden="true" />
                    <div className={styles.barGroup}>
                      {barBtn('Highlight', highlightSvg, () => toggleTool('highlight'), { active: tool === 'highlight' })}
                      {barBtn('Comment', commentSvg, () => toggleTool('comment'), { active: tool === 'comment' })}
                    </div>
                  </>
                )}
              </>
            )}
          </div>
          )}

        </div>
      </div>

      {/* Phone "Document tools" sheet (shared with Version 2). */}
      {((isNarrow && toolsIn !== 'single') || mobileBar) && (
        <DocumentToolsSheet
          open={toolsOpen}
          onClose={() => setToolsOpen(false)}
          zoomLabel={`${zoomPct}%`}
          canZoomOut={zoomPct > ZOOM_MIN}
          canZoomIn={zoomPct < ZOOM_MAX}
          onZoomOut={() => zoomBy(-ZOOM_STEP)}
          onZoomIn={() => zoomBy(ZOOM_STEP)}
          viewRows={[
            { key: 'fit-width', label: 'Fit to width', icon: fitWidthSvg, selected: fit === 'width', onPick: () => setFit('width') },
            { key: 'fit-page', label: 'Fit to page', icon: fitPageSvg, selected: fit === 'page', onPick: () => setFit('page') },
            { key: 'actual', label: 'Actual size (100%)', icon: actualSizeSvg, selected: fit === 'none' && zoom === 100,
              onPick: () => { setFit('none'); setZoom(100) } },
            { key: 'fullscreen', label: toolsIn === 'single' ? 'Full screen' : 'Fullscreen', icon: focusSvg, selected: focus, onPick: () => setFocus(f => !f) },
          ]}
          toolRows={toolsIn === 'single'
            /* Version 6: same order as its top bar — comment · draw · highlight. */
            ? [
              { key: 'comment', label: 'Add comment', icon: commentSvg, selected: tool === 'comment', onPick: () => toggleTool('comment') },
              { key: 'draw', label: 'Draw', icon: drawingSvg, selected: tool === 'draw', onPick: () => toggleTool('draw') },
              { key: 'highlight', label: 'Highlight', icon: highlightSvg, selected: tool === 'highlight', onPick: () => toggleTool('highlight') },
              /* Phones: Download moves from the bar into the sheet. */
              { key: 'download', label: 'Download', icon: downloadSvg, onPick: () => console.log('download board book') },
            ]
            : [
              { key: 'highlight', label: 'Highlight', icon: highlightSvg, selected: tool === 'highlight', onPick: () => toggleTool('highlight') },
              { key: 'comment', label: 'Add comment', icon: commentSvg, selected: tool === 'comment', onPick: () => toggleTool('comment') },
            ]}
        />
      )}

      {rightPanel === 'search' && (
        <SearchPanel book={book} onClose={() => setRightPanel(null)} onGoToPage={goToPage} />
      )}
      {rightPanel === 'ai' && <AiPanel onClose={() => setRightPanel(null)} />}
    </div>
  )
}
