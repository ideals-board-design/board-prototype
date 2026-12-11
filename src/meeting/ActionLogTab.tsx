/* ActionLogTab — Meeting › Action log. Figma: Meetings 33037:404462
   Flows: status filter · assignee filter · list (expand/collapse, export) ·
   empty states · open task drawer. */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button }          from '../components/Button/Button'
import { Dropdown, type DropdownOption } from '../components/Dropdown/Dropdown'
import { Drawer }          from '../components/Drawer/Drawer'
import { Modal }           from '../components/Modal/Modal'
import { BadgeCounter }    from '../components/BadgeCounter/BadgeCounter'
import { StickyFooter }    from '../components/StickyFooter/StickyFooter'
import { Tooltip }         from '../components/Tooltip/Tooltip'
import { ToastContainer, type ToastContainerHandle } from '../components/ToastContainer/ToastContainer'
import { BadgeStatus }     from '../components/BadgeStatus/BadgeStatus'
import { Avatar }          from '../components/Avatar/Avatar'
import { EmptyState }      from '../components/EmptyState/EmptyState'
import { TableCell, TableHeaderCell } from '../components/TableCell/TableCell'
import { TableAvatarCell } from '../components/TableAvatarCell/TableAvatarCell'
import { TextField }       from '../components/TextField/TextField'
import { DatePicker }      from '../components/DatePicker/DatePicker'
import { Checkbox }        from '../components/Checkbox/Checkbox'
import { Autocomplete, type AutocompleteOption } from '../components/Autocomplete/Autocomplete'
import { ActionMenu }      from './ActionMenu'
import { ColumnsMenu }     from './ColumnsMenu'
import { downloadBlob, toXlsxBlob, xlsxFileName, type XlsxExportMeta } from './exportFiles'
import { useBreakpoint }   from '../hooks/useBreakpoint'
import { arrows }          from '../icons/arrows'
import { actions }         from '../icons/actions'
import { condition }       from '../icons/condition'
import { fileFormat }      from '../icons/fileFormat'
import { files }           from '../icons/files'
import { dateTime }        from '../icons/dateTime'
import {
  SEED_GROUPS, STATUSES, STATUS_COLOR, USERS, NO_FILTERS,
  filterGroups, hasFilters, formatDue, userById,
  type ActionGroup, type ActionItem, type ActionStatus, type ActionFilters,
} from './actionLogData'
import styles from './ActionLogTab.module.css'

/* ── Icons ─────────────────────────────────────────────────── */
const svgOf = (set: { name: string; svg: string }[], name: string) => set.find(i => i.name === name)!.svg

/* Header rows of the XLSX export (prototype workspace + signed-in secretary). */
const EXPORT_META: XlsxExportMeta = { workspace: 'STAR Enterprises', requestedBy: 'Olivia Thompson' }
const sortingSvg     = svgOf(arrows,     'expand')
const chevronDownSvg = svgOf(arrows,     'angle-down-fill')
const chevronRightSvg = svgOf(arrows,    'angle-right-fill')
const externalLinkSvg = svgOf(actions,   'external-link-alt')
const arrowLeftSvg   = svgOf(arrows,     'arrow-left')
const arrowRightSvg  = svgOf(arrows,     'arrow-right')
const multiplySvg    = svgOf(actions,    'multiply')
const plusSvg        = svgOf(actions,    'plus')
const actionSvg      = svgOf(dateTime,   'tasks')
const signatureSvg   = svgOf(files,      'file-signature')
const surveySvg      = svgOf(files,      'file0-survey')
const trashSvg       = svgOf(actions,    'trash-alt')
const downloadSvg    = svgOf(actions,    'download-alt')
const filterOffSvg   = svgOf(actions,    'filter-slash')
const filterSvg      = svgOf(actions,    'filter')
const checkCircleSvg = svgOf(condition,  'check-circle')
const pdfSvg         = svgOf(fileFormat, 'format-pdf')
const fileDefaultSvg = svgOf(files,      'file-default')
const xlsxSvg        = svgOf(fileFormat, 'format-xlsx')

const avatarUrl = (id: string) => `https://i.pravatar.cc/40?u=${id}`
const initialsOf = (name: string) => {
  const p = name.trim().split(/\s+/)
  return ((p[0]?.[0] ?? '') + (p[p.length - 1]?.[0] ?? '')).toUpperCase()
}
const Icon = ({ svg }: { svg: string }) => <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: svg }} />

/* ── Filter options ────────────────────────────────────────── */
/* Status filter (Figma 33039:12623): each option is shown as its status badge. */
const STATUS_OPTIONS: DropdownOption[] = STATUSES.map(s => ({
  value: s,
  label: s,
  labelNode: <BadgeStatus type={statusBadgeType(s)} label={s} />,
}))
const ASSIGNEE_OPTIONS: DropdownOption[] = USERS.map(u => ({
  value: u.id,
  label: u.name,
  avatar: { src: u.photo ? avatarUrl(u.id) : undefined, initials: initialsOf(u.name) },
}))

/* Assignee picker options (Figma Tasks 4354:64992): groups, then users. */
const GROUP_OPTIONS: AutocompleteOption[] = [
  { value: 'g-audit', label: 'Audit Committee',   avatar: { type: 'group', initials: 'A' } },
  { value: 'g-board', label: 'Board of Directors', avatar: { type: 'group', initials: 'B' } },
]
const USER_OPTIONS: AutocompleteOption[] = USERS.map(u => ({
  value: u.id,
  label: u.name,
  avatar: { src: u.photo ? avatarUrl(u.id) : undefined, initials: initialsOf(u.name) },
}))
const PEOPLE_OPTIONS: AutocompleteOption[] = [...GROUP_OPTIONS, ...USER_OPTIONS]

/* Agenda items for the "Linked to" picker (Figma Tasks 4354:66800). */
const AGENDA_OPTIONS: AutocompleteOption[] = [
  '1. Call to Order',
  '2. Results of 2026 Q3',
  '2.1. Financial Performance: Growth Indicators',
  '3. CEO Report to Shareholders',
  '4. Committee Reports',
  '5. Review of the action log',
].map(l => ({ value: l, label: l }))

function statusBadgeType(s: ActionStatus) {
  return s === 'Completed' ? 'positive' : s === 'Overdue' ? 'danger' : s === 'Draft' ? 'warning' : 'neutral'
}

/** How long the vertical scrollbar stays visible after scrolling stops (as macOS overlay bars). */
const V_SCROLLBAR_HIDE_MS = 1000

/* ── Table columns — customisable via the header "columns" menu ── */
type ColKey = 'status' | 'assignee' | 'due' | 'createdBy' | 'createdOn' | 'completedOn'
const COLUMN_LABEL: Record<ColKey, string> = {
  status: 'Status', assignee: 'Assignee', due: 'Due date',
  createdBy: 'Created by', createdOn: 'Created on', completedOn: 'Completed on',
}
const DEFAULT_COLUMN_ORDER: ColKey[] = ['status', 'assignee', 'due', 'completedOn', 'createdBy', 'createdOn']
const COL_CLASS: Record<ColKey, string> = {
  status: 'colStatus', assignee: 'colAssignee', due: 'colDue',
  createdBy: 'colCreatedBy', createdOn: 'colCreatedOn', completedOn: 'colCompletedOn',
}
const COL_HAS_CLASS: Record<ColKey, string> = {
  status: 'hasStatus', assignee: 'hasAssignee', due: 'hasDue',
  createdBy: 'hasCreatedBy', createdOn: 'hasCreatedOn', completedOn: 'hasCompletedOn',
}

/* ── New request (Request ▾ menu) — empty drafts as in the Tasks drawer ── */
type RequestKind = 'action' | 'signature' | 'survey'
const REQUEST_KINDS: Record<RequestKind, { label: string; icon: string; titlePlaceholder: string }> = {
  action:    { label: 'Action',            icon: actionSvg,    titlePlaceholder: 'Add title' },
  signature: { label: 'Signature request', icon: signatureSvg, titlePlaceholder: 'Task title' },
  survey:    { label: 'Survey',            icon: surveySvg,    titlePlaceholder: 'Add title' },
}

/* ── Component ─────────────────────────────────────────────── */
export interface ActionLogTabProps {
  /** Seed data; defaults to the Figma sample meetings. */
  groups?: ActionGroup[]
  /** How extra columns are made discoverable when the table scrolls sideways (test versions).
   *  `default` = the Meeting prototype; `scrollbar` = always-visible sticky bar;
   *  `buttons` = ← → buttons; `shadow` = edge shadow hint. */
  scrollPattern?: 'default' | 'scrollbar' | 'buttons' | 'shadow'
  /** The meeting this Action log is opened from — a new action is linked to it by default. */
  currentMeeting?: string
  /** Page-level slot beside the main column (Meeting page). When given, the task drawer
   *  renders there so it runs the full page height, next to the header and tabs
   *  (Figma Meetings 33634:29818). Without it the drawer sits inside the tab. */
  drawerContainer?: HTMLElement | null
}

/** One column's worth of horizontal travel for the ← → buttons. */
const SCROLL_STEP = 200

export function ActionLogTab({ groups: seed = SEED_GROUPS, scrollPattern = 'default', currentMeeting = 'Board of Directors / December 2026', drawerContainer }: ActionLogTabProps = {}) {
  const [groups,   setGroups]   = useState<ActionGroup[]>(seed)
  const [filters,  setFilters]  = useState<ActionFilters>(NO_FILTERS)
  /* The first two meetings start open, as in the mockups. */
  const [open,     setOpen]     = useState<Set<string>>(() => new Set(seed.slice(0, 2).map(g => g.id)))
  const [selected, setSelected] = useState<string | null>(null)
  /* A new, empty request being drafted (Request ▾ menu). Mutually exclusive with `selected`. */
  const [creating, setCreating] = useState<{ kind: RequestKind; key: number } | null>(null)
  const [draftTitle, setDraftTitle] = useState('')
  /* Latest field values of the new-action draft, read when it is published. */
  const draftRef = useRef<RequestDraft | null>(null)
  const [colOrder, setColOrder] = useState<ColKey[]>(DEFAULT_COLUMN_ORDER)
  const [colHidden, setColHidden] = useState<ReadonlySet<string>>(new Set())
  const shownCols = colOrder.filter(k => !colHidden.has(k))
  const lastKind = useRef<RequestKind>('action')
  /* Horizontal-scroll state (buttons / edge-shadow patterns). */
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canLeft,  setCanLeft]  = useState(false)
  const [canRight, setCanRight] = useState(false)
  /* Vertical scrollbar behaves like the standard (overlay) one: its thumb shows only
     while the table scrolls up/down, then hides. The horizontal one is always shown. */
  const [vScrolling, setVScrolling] = useState(false)
  const lastTop = useRef(0)
  const vHideTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(vHideTimer.current), [])
  /* Chrome does not repaint a ::-webkit-scrollbar when only a class changes; touching an
     inline style (scrollbar-gutter: auto is the default, so nothing shifts) forces it. */
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.style.scrollbarGutter = vScrolling ? 'auto' : ''
  }, [vScrolling])
  const syncScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    setCanLeft(el.scrollLeft > 1)
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1)
    if (el.scrollTop !== lastTop.current) {
      lastTop.current = el.scrollTop
      setVScrolling(true)
      window.clearTimeout(vHideTimer.current)
      vHideTimer.current = window.setTimeout(() => setVScrolling(false), V_SCROLLBAR_HIDE_MS)
    }
  }, [])
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    syncScroll()
    const ro = new ResizeObserver(syncScroll)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => ro.disconnect()
  }, [syncScroll])
  function scrollByStep(dir: 1 | -1) {
    scrollRef.current?.scrollBy({ left: dir * SCROLL_STEP, behavior: 'smooth' })
  }
  if (creating) lastKind.current = creating.kind
  function startRequest(kind: RequestKind) {
    setSelected(null)
    setDraftTitle('')
    draftRef.current = null
    setCreating(c => ({ kind, key: (c?.key ?? 0) + 1 }))
  }

  /* Publish — the draft becomes an action under its linked meeting (a new
     meeting group is added on top when that meeting has no actions yet). */
  function publishDraft() {
    const d = draftRef.current
    const meeting = d?.meeting || currentMeeting
    const id = `new-${Date.now()}`
    const action: ActionItem = {
      id,
      title: draftTitle.trim() || 'Untitled action',
      status: 'In progress',
      assignees: d?.assignees.length ? d.assignees : ['olivia'],
      doneBy: [],
      due: d?.due ? toIsoDate(d.due) : '2026-12-11',
      createdBy: 'olivia',
      createdOn: toIsoDate(new Date()),
      completedOn: null,
      linkedTo: [meeting, d?.agendaItem ?? ''].filter(Boolean),
      description: d?.description ?? '',
      attachments: [],
    }
    const groupId = groups.find(g => g.name === meeting)?.id ?? `m-${meeting}`
    setGroups(gs => gs.some(g => g.id === groupId)
      ? gs.map(g => (g.id === groupId ? { ...g, actions: [action, ...g.actions] } : g))
      : [{ id: groupId, name: meeting, actions: [action] }, ...gs])
    setOpen(o => new Set(o).add(groupId))
    setCreating(null)
    setSelected(id)
  }
  const [filtersOpen, setFiltersOpen] = useState(false)

  /* Drawer width is fixed at 460 (inline ≥1024, overlay on tablet); only phones
     get a full-width overlay. */
  const { tier, isCompact } = useBreakpoint()
  const drawerOverlay = tier === 'mobile'
  const drawerWidth = drawerOverlay && !isCompact ? '100%' : 460

  const visible = useMemo(() => filterGroups(groups, filters), [groups, filters])
  const filtering = hasFilters(filters)
  const totalActions = groups.reduce((n, g) => n + g.actions.length, 0)

  /* Active filters show their matches, so every surviving meeting opens. */
  function applyFilters(next: ActionFilters) {
    setFilters(next)
    setOpen(hasFilters(next)
      ? new Set(filterGroups(groups, next).map(g => g.id))
      : new Set(seed.slice(0, 2).map(g => g.id)))
  }

  const toggleGroup = (id: string) =>
    setOpen(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })

  const allOpen = visible.length > 0 && visible.every(g => open.has(g.id))
  const toggleAll = () => setOpen(allOpen ? new Set() : new Set(visible.map(g => g.id)))

  /* Export menu (Figma Meetings 34540:143651): the current — filtered — table as XLSX,
     or attached to an agenda item of this meeting. */
  const [agendaExportOpen, setAgendaExportOpen] = useState(false)
  const [agendaTarget, setAgendaTarget] = useState('')
  const toastRef = useRef<ToastContainerHandle>(null)
  const exportItems = [
    { key: 'xlsx', label: 'Export as XLSX', icon: xlsxSvg, onSelect: () => {
      const meta = { ...EXPORT_META, date: new Date() }
      downloadBlob(toXlsxBlob(visible, meta), xlsxFileName(meta))
    } },
    { key: 'agenda', label: 'Export to agenda', icon: fileDefaultSvg, onSelect: () => {
      setAgendaTarget('')
      setAgendaExportOpen(true)
    } },
  ]
  function exportToAgenda() {
    setAgendaExportOpen(false)
    toastRef.current?.add({ state: 'success', message: `Action log added to “${agendaTarget}”` })
  }

  /* ── Drawer state — keeps the last task while the panel slides out ── */
  const selectedItem = useMemo(
    () => groups.flatMap(g => g.actions).find(a => a.id === selected) ?? null,
    [groups, selected],
  )
  const lastItem = useRef<ActionItem | null>(null)
  if (selectedItem) lastItem.current = selectedItem
  const drawerItem = selectedItem ?? lastItem.current

  function updateItem(id: string, patch: (a: ActionItem) => ActionItem) {
    setGroups(gs => gs.map(g => ({ ...g, actions: g.actions.map(a => (a.id === id ? patch(a) : a)) })))
  }
  function deleteItem(id: string) {
    setSelected(null)
    setGroups(gs => gs.map(g => ({ ...g, actions: g.actions.filter(a => a.id !== id) })))
  }

  const filterCount = filters.statuses.length + filters.assignees.length
  const filterControls = (
    <>
      <Dropdown
        mode="multi"
        size="m"
        placeholder="All statuses"
        options={STATUS_OPTIONS}
        droplistClassName={styles.filterDroplist}
        value={filters.statuses}
        onChange={v => applyFilters({ ...filters, statuses: v as string[] })}
        clearable
        className={styles.filter}
      />
      <Dropdown
        mode="multi"
        size="m"
        placeholder="All assignees"
        options={ASSIGNEE_OPTIONS}
        droplistClassName={styles.filterDroplist}
        value={filters.assignees}
        onChange={v => applyFilters({ ...filters, assignees: v as string[] })}
        clearable
        className={styles.filter}
      />
    </>
  )

  const columnsMenu = (
    <ColumnsMenu
      className={styles.columnsBtn}
      items={[
        { key: 'name', label: 'Name', locked: true },
        ...colOrder.map(k => ({ key: k, label: COLUMN_LABEL[k], locked: k === 'due' })),
      ]}
      hidden={colHidden}
      onChange={(order, hidden) => {
        setColOrder(order.filter((k): k is ColKey => k !== 'name'))
        setColHidden(hidden)
      }}
    />
  )

  /* Task drawer — an existing task, or an empty draft from Create */
  const drawer = (
    <Drawer
      variant={drawerOverlay ? 'overlay' : 'inline'}
      width={drawerWidth}
      open={selectedItem !== null || creating !== null}
      onClose={() => { setSelected(null); setCreating(null) }}
      bodyClassName={styles.drawerBody}
      {...(creating
        ? {
            key: `new-${creating.key}`,
            title: draftTitle,
            onTitleChange: setDraftTitle,
            titlePlaceholder: REQUEST_KINDS[creating.kind].titlePlaceholder,
            titleAutoFocus: true,
            headerType: REQUEST_KINDS[creating.kind].label,
            headerTypeIcon: REQUEST_KINDS[creating.kind].icon,
            headerBadge: creating.kind === 'signature' ? undefined : <BadgeStatus type="warning" label="Draft" />,
          }
        : {
            title: drawerItem?.title ?? '',
            titleReadOnly: true,
            headerType: 'Action',
            headerBadge: drawerItem ? <BadgeStatus type={statusBadgeType(drawerItem.status)} label={drawerItem.status} /> : undefined,
          })}
      footer={creating ? (
        creating.kind === 'action' ? (
          <StickyFooter
            variant="drawer"
            left={<Button variant="primary" size="m" onClick={publishDraft}>Publish</Button>}
          />
        ) : creating.kind === 'survey' && (
          <StickyFooter
            variant="drawer"
            left={<Button variant="primary" size="m">View</Button>}
            right={
              <Tooltip label="Delete" position="top">
                <Button variant="secondary" intent="danger" size="m" iconOnly={<Icon svg={trashSvg} />} aria-label="Delete draft" onClick={() => setCreating(null)} />
              </Tooltip>
            }
          />
        )
      ) : drawerItem && (
        <StickyFooter
          variant="drawer"
          left={
            <Button
              variant="primary"
              size="m"
              disabled={drawerItem.status === 'Completed'}
              onClick={() => updateItem(drawerItem.id, a => ({ ...a, status: 'Completed', doneBy: [...a.assignees] }))}
            >
              Complete
            </Button>
          }
          right={
            <Tooltip label="Delete" position="top">
              <Button
                variant="secondary"
                intent="danger"
                size="m"
                iconOnly={<Icon svg={trashSvg} />}
                aria-label="Delete task"
                onClick={() => deleteItem(drawerItem.id)}
              />
            </Tooltip>
          }
        />
      )}
    >
      {creating
        ? (
          <NewRequestForm
            key={creating.key}
            kind={creating.kind}
            currentMeeting={currentMeeting}
            meetings={[currentMeeting, ...groups.map(g => g.name).filter(n => n !== currentMeeting)]}
            onDraftChange={d => { draftRef.current = d }}
          />
        )
        : drawerItem && <TaskDetails item={drawerItem} onChange={patch => updateItem(drawerItem.id, patch)} />}
    </Drawer>
  )
  return (
    <div className={styles.root}>
      <div className={styles.main}>

        {/* Toolbar — Figma "Filters for action log": Default / Short (icon-only actions, 198px filters) */}
        <div className={styles.toolbar}>
          <div className={styles.actions}>
            {/* Create — opens a new action draft directly, no Action / Signature / Survey menu (Figma Meetings 33626:82792). */}
            <Button
              variant="primary"
              size="m"
              className={styles.defaultOnly}
              iconLeft={<Icon svg={plusSvg} />}
              onClick={() => startRequest('action')}
            >
              Create
            </Button>
            <Tooltip label="Create" position="top" wrapperClassName={styles.shortOnly}>
              <Button
                variant="primary"
                size="m"
                iconOnly={<Icon svg={plusSvg} />}
                aria-label="Create"
                onClick={() => startRequest('action')}
              />
            </Tooltip>
            {([false, true] as const).map(iconOnly => (
              <ActionMenu
                key={String(iconOnly)}
                className={iconOnly ? styles.shortOnly : styles.defaultOnly}
                trigger="button"
                triggerVariant="secondary"
                triggerLabel="Export"
                triggerIcon={downloadSvg}
                iconOnlyTrigger={iconOnly}
                tooltip={iconOnly ? 'Export' : undefined}
                align="left"
                disabled={visible.length === 0}
                items={exportItems}
              />
            ))}
          </div>

          <div className={styles.filters}>
            {/* Wide pane: filters inline. Narrow pane (Reports pattern): one Filters button. */}
            <div className={styles.filtersInline}>
              {filterControls}
            </div>
            <Button
              variant="secondary"
              intent="neutral"
              size="m"
              className={styles.filtersBtn}
              iconLeft={<Icon svg={filterSvg} />}
              onClick={() => setFiltersOpen(true)}
            >
              Filters
              {filterCount > 0 && <BadgeCounter count={filterCount} variant="regular" />}
            </Button>
            <Button
              variant="tertiary"
              intent="neutral"
              size="m"
              className={styles.clearBtn}
              iconLeft={<Icon svg={filterOffSvg} />}
              disabled={!filtering}
              onClick={() => applyFilters(NO_FILTERS)}
            >
              Clear filters
            </Button>
          </div>
        </div>

        {/* Table */}
        <div className={[
          styles.scrollFrame,
          scrollPattern === 'shadow'  && styles.shadowFrame,
          scrollPattern === 'shadow'  && canRight && styles.shadowRight,
          scrollPattern === 'shadow'  && canLeft  && styles.shadowLeft,
        ].filter(Boolean).join(' ')}>
        <div
          ref={scrollRef}
          onScroll={syncScroll}
          className={[
            styles.tableScroll,
            vScrolling && styles.vScrolling,
            scrollPattern === 'scrollbar' && styles.alwaysScrollbar,
            scrollPattern === 'buttons'   && styles.hiddenScrollbar,
          ].filter(Boolean).join(' ')}
        >
          <div className={styles.tableWrap}>
          {visible.length > 0 && (
            <div className={styles.columnsAnchor}>
              {scrollPattern === 'buttons' ? (
                <div className={styles.headerTools}>
                  <Button
                    variant="tertiary" intent="neutral" size="m"
                    iconOnly={<Icon svg={arrowLeftSvg} />}
                    disabled={!canLeft}
                    onClick={() => scrollByStep(-1)}
                    aria-label="Scroll columns left"
                  />
                  <Button
                    variant="tertiary" intent="neutral" size="m"
                    iconOnly={<Icon svg={arrowRightSvg} />}
                    disabled={!canRight}
                    onClick={() => scrollByStep(1)}
                    aria-label="Scroll columns right"
                  />
                  {columnsMenu}
                </div>
              ) : columnsMenu}
            </div>
          )}
          <table className={[
            styles.table,
            scrollPattern === 'buttons' && styles.trailWide,
            ...shownCols.map(k => styles[COL_HAS_CLASS[k]]),
          ].filter(Boolean).join(' ')}>
            <colgroup>
              <col />
              {shownCols.map(k => (
                <col
                  key={k}
                  className={[styles[COL_CLASS[k]], k === 'status' ? '' : styles.extraCol].filter(Boolean).join(' ')}
                />
              ))}
              <col className={styles.colTrail} />
            </colgroup>
            <thead>
              <tr>
                <th className={styles.expandTh}>
                  <div className={styles.expandInner}>
                    <Tooltip label={allOpen ? 'Collapse' : 'Expand'} position="top">
                      <Button
                        variant="tertiary"
                        intent="neutral"
                        size="m"
                        iconOnly={<Icon svg={sortingSvg} />}
                        onClick={toggleAll}
                        disabled={visible.length === 0}
                        aria-label={allOpen ? 'Collapse all meetings' : 'Expand all meetings'}
                      />
                    </Tooltip>
                    <span className={styles.thLabel}>Meeting and actions</span>
                  </div>
                </th>
                {shownCols.map(k => (
                  <TableHeaderCell key={k} className={k === 'status' ? undefined : styles.extraCol}>
                    {COLUMN_LABEL[k]}
                  </TableHeaderCell>
                ))}
                {/* Trailing cell: room for the columns button, so rows run to the table's right edge. */}
                <th className={styles.trailTh} aria-hidden="true" />
              </tr>
            </thead>
            {visible.length > 0 && (
              <tbody>
                {visible.map(g => {
                  const isOpen = open.has(g.id)
                  return [
                    <tr key={g.id} className={styles.groupRow}>
                      <td colSpan={2 + shownCols.length} className={styles.groupTd}>
                        {/* The whole row toggles; the open-meeting link sits inside it, so the
                            row is a plain container rather than a <button> (no nested controls). */}
                        <div className={styles.groupBtn} onClick={() => toggleGroup(g.id)}>
                          <button type="button" className={styles.groupToggle} aria-expanded={isOpen}>
                            <span className={styles.chevron}><Icon svg={isOpen ? chevronDownSvg : chevronRightSvg} /></span>
                            <span className={styles.groupName}>{g.name}</span>
                          </button>
                          {/* Open meeting in a new tab (Figma Meetings 34408:329074) — not for the
                              meeting the user is already on. */}
                          {g.name !== currentMeeting && (
                          <Tooltip label="Open meeting" position="top">
                            <a
                              href="/meeting.html"
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.openMeeting}
                              aria-label={`Open ${g.name} in a new tab`}
                              onClick={e => e.stopPropagation()}
                            >
                              <Icon svg={externalLinkSvg} />
                            </a>
                          </Tooltip>
                          )}
                          <span className={styles.count}>{g.actions.length}</span>
                        </div>
                      </td>
                    </tr>,
                    ...(isOpen ? g.actions.map(a => {
                      const lead = userById(a.assignees[0])
                      return (
                        <tr
                          key={a.id}
                          className={[styles.row, selected === a.id ? styles.rowSelected : ''].filter(Boolean).join(' ')}
                          onClick={() => { setCreating(null); setSelected(id => (id === a.id ? null : a.id)) }}
                        >
                          <TableCell truncate className={styles.titleTd}>{a.title}</TableCell>
                          {shownCols.map(k => k === 'status' ? (
                            <TableCell key={k} badge={a.status} badgeColor={STATUS_COLOR[a.status]} className={styles.statusCell} />
                          ) : k === 'assignee' ? (
                            <TableAvatarCell
                              key={k}
                              name={lead.name}
                              src={lead.photo ? avatarUrl(lead.id) : undefined}
                              className={styles.extraCol}
                              extra={a.assignees.length > 1 ? a.assignees.length - 1 : undefined}
                            />
                          ) : k === 'createdBy' ? (
                            <TableAvatarCell
                              key={k}
                              name={userById(a.createdBy).name}
                              src={userById(a.createdBy).photo ? avatarUrl(a.createdBy) : undefined}
                              className={styles.extraCol}
                            />
                          ) : k === 'due' ? (
                            <TableCell key={k} className={styles.extraCol}>{formatDue(a.due)}</TableCell>
                          ) : (
                            <TableCell key={k} className={styles.extraCol}>
                              {k === 'createdOn' ? formatDue(a.createdOn) : a.completedOn ? formatDue(a.completedOn) : '–'}
                            </TableCell>
                          ))}
                          {/* Row-hover "…" menu, in the trailing cell. */}
                          <td className={styles.trailTd} onClick={e => e.stopPropagation()}>
                            <ActionMenu
                              className={styles.rowActions}
                              size="m"
                              tooltip="More"
                              ariaLabel={`More options for ${a.title}`}
                              items={[{ key: 'delete', label: 'Delete', icon: trashSvg, danger: true, onSelect: () => deleteItem(a.id) }]}
                            />
                          </td>
                          {/* Phone: status • assignee under the title (replaces the columns). */}
                          <td className={styles.metaCell}>
                            {a.status}<span className={styles.dot} aria-hidden="true" />{lead.name}{a.assignees.length > 1 ? ` +${a.assignees.length - 1}` : ''}
                          </td>
                        </tr>
                      )
                    }) : []),
                  ]
                })}
              </tbody>
            )}
          </table>
          </div>

          {visible.length === 0 && (
            totalActions === 0 ? (
              <EmptyState
                illustration="folder-no-documents"
                title="No actions yet"
                description="Actions assigned in this group will appear here."
                className={styles.empty}
              />
            ) : (
              <EmptyState
                illustration="folder-no-results"
                title="No matching tasks"
                description="Try adjusting your filters to find tasks from past meetings, different statuses, or specific people"
                className={styles.empty}
              />
            )
          )}
        </div>
        </div>
      </div>

      {/* Filters panel (narrow pane) */}
      <Modal
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        footer={
          <>
            <Button variant="tertiary" intent="neutral" size="m" disabled={!filtering} onClick={() => applyFilters(NO_FILTERS)}>Clear filters</Button>
            <Button variant="primary" size="m" onClick={() => setFiltersOpen(false)}>Done</Button>
          </>
        }
      >
        <div className={styles.filtersPanel}>{filterControls}</div>
      </Modal>

      {/* Export to agenda (Figma Meetings 34540:143675) */}
      <Modal
        open={agendaExportOpen}
        onClose={() => setAgendaExportOpen(false)}
        title="Export to agenda"
        footer={
          <>
            <Button variant="secondary" intent="neutral" size="m" onClick={() => setAgendaExportOpen(false)}>Cancel</Button>
            <Button variant="primary" size="m" disabled={!agendaTarget} onClick={exportToAgenda}>Export</Button>
          </>
        }
      >
        <div className={styles.agendaExport}>
          <p className={styles.agendaExportText}>Add the action log as an attachment to an agenda item of this meeting</p>
          <Dropdown
            label="Agenda item title"
            placeholder="Choose agenda item"
            options={AGENDA_OPTIONS}
            value={agendaTarget}
            onChange={v => setAgendaTarget(v as string)}
          />
        </div>
      </Modal>

      <ToastContainer ref={toastRef} />

      {drawerContainer ? createPortal(drawer, drawerContainer) : drawer}
    </div>
  )
}

/* ── Drawer body ───────────────────────────────────────────── */
function TaskDetails({ item, onChange }: { item: ActionItem; onChange: (patch: (a: ActionItem) => ActionItem) => void }) {
  const doneCount = item.doneBy.length

  function toggleDone(id: string) {
    onChange(a => {
      const doneBy = a.doneBy.includes(id) ? a.doneBy.filter(x => x !== id) : [...a.doneBy, id]
      const status: ActionStatus =
        doneBy.length === a.assignees.length ? 'Completed'
          : a.status === 'Completed' ? 'In progress' : a.status
      return { ...a, doneBy, status }
    })
  }

  const addable: DropdownOption[] = USERS
    .filter(u => !item.assignees.includes(u.id))
    .map(u => ({ value: u.id, label: u.name, avatar: { src: u.photo ? avatarUrl(u.id) : undefined, initials: initialsOf(u.name) } }))

  return (
    <div className={styles.details}>
      <div className={styles.form}>
        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h3 className={styles.sectionTitle}>Assignee</h3>
            <span className={styles.sectionMeta}>Completed {doneCount}/{item.assignees.length}</span>
          </div>
          <ul className={styles.people}>
            {item.assignees.map(id => {
              const u = userById(id)
              const done = item.doneBy.includes(id)
              return (
                <li key={id} className={styles.person}>
                  <Avatar size="s" variant={u.photo ? 'picture' : 'letters'} src={u.photo ? avatarUrl(u.id) : undefined} initials={initialsOf(u.name)} alt={u.name} />
                  <span className={styles.personName}>{u.name}</span>
                  <Tooltip label={done ? 'Mark as not done' : 'Mark as done'} position="top">
                    <Button
                      variant="tertiary"
                      intent="neutral"
                      size="m"
                      iconOnly={<span className={done ? styles.done : undefined} style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: checkCircleSvg }} />}
                      aria-label={`${done ? 'Mark as not done' : 'Mark as done'}: ${u.name}`}
                      aria-pressed={done}
                      onClick={() => toggleDone(id)}
                    />
                  </Tooltip>
                </li>
              )
            })}
          </ul>
          {addable.length > 0 && (
            <Dropdown
              variant="no-border"
              size="m"
              placeholder="Choose user"
              options={addable}
              onChange={v => onChange(a => ({ ...a, assignees: [...a.assignees, v as string] }))}
            />
          )}
        </section>

        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Due date</h3>
          <p className={styles.value}>{formatDue(item.due)}</p>
        </section>

        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Linked to</h3>
          {item.linkedTo.map(l => <p key={l} className={styles.value}>{l}</p>)}
        </section>

        <section className={styles.section}>
          <h3 className={styles.sectionTitle}>Description</h3>
          <TextField
            multiline
            variant="no-border"
            size="m"
            placeholder="Add details about task"
            value={item.description}
            onChange={e => onChange(a => ({ ...a, description: e.target.value }))}
            aria-label="Description"
          />
        </section>
      </div>

      <section className={styles.attachments}>
        <h3 className={styles.sectionTitle}>Attachments</h3>
        {item.attachments.map(f => (
          <div key={f.id} className={styles.file}>
            <span className={styles.fileIcon}><Icon svg={pdfSvg} /></span>
            <span className={styles.fileName}>{f.name}</span>
            <Button
              variant="tertiary"
              intent="neutral"
              size="m"
              iconOnly={<Icon svg={multiplySvg} />}
              aria-label={`Remove ${f.name}`}
              onClick={() => onChange(a => ({ ...a, attachments: a.attachments.filter(x => x.id !== f.id) }))}
            />
          </div>
        ))}
        <div className={styles.upload}>
          <span>Upload document or drag and drop</span>
          <Button variant="secondary" intent="neutral" size="m">Upload</Button>
        </div>
      </section>
    </div>
  )
}

/** Field values of a new request draft, lifted so the drawer footer can publish it. */
interface RequestDraft {
  assignees:   string[]
  due:         Date | null
  meeting:     string
  agendaItem:  string
  description: string
}

/** Local-date ISO string (YYYY-MM-DD), matching the sample data's `due` format. */
function toIsoDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/* ── New request form — empty draft (Figma Tasks drawer: Action 11674:20143,
      Survey 12401:29718, Signature request) ────────────────── */
function NewRequestForm({ kind, meetings, currentMeeting, onDraftChange }: {
  kind: RequestKind
  meetings: string[]
  /** A new action starts linked to the meeting the Action log is opened from. */
  currentMeeting: string
  onDraftChange?: (draft: RequestDraft) => void
}) {
  const [assignees, setAssignees] = useState<string[]>([])
  const [signer, setSigner] = useState<string>('')
  const [due, setDue] = useState<Date | null>(null)
  const [meeting, setMeeting] = useState<string>(kind === 'action' ? currentMeeting : '')
  const [agendaItem, setAgendaItem] = useState<string>('')
  const [description, setDescription] = useState('')

  useEffect(() => {
    onDraftChange?.({ assignees, due, meeting, agendaItem, description })
  }, [assignees, due, meeting, agendaItem, description, onDraftChange])

  const hasAssignee = kind === 'signature' ? signer !== '' : assignees.length > 0

  const userField = (title: string) => (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>{title}</h3>
      {kind === 'signature' ? (
        <Autocomplete
          variant="no-border"
          clearable
          options={USER_OPTIONS}
          value={signer}
          placeholder="Choose user"
          aria-label={title}
          onChange={v => setSigner(v as string)}
        />
      ) : (
        <Autocomplete
          variant="no-border"
          clearable
          multiple
          options={PEOPLE_OPTIONS}
          value={assignees}
          placeholder="Choose user"
          aria-label={title}
          onChange={v => setAssignees(v as string[])}
        />
      )}
      {kind !== 'signature' && assignees.length > 0 && (
        <ul className={styles.draftPeople}>
          {assignees.map(id => {
            const o = PEOPLE_OPTIONS.find(x => x.value === id)
            if (!o) return null
            return (
              <li key={id} className={styles.draftPerson}>
                <Avatar
                  size="s"
                  type={o.avatar?.type ?? 'user'}
                  variant={o.avatar?.src ? 'picture' : 'letters'}
                  src={o.avatar?.src}
                  initials={o.avatar?.initials}
                  alt={o.label}
                />
                <span className={styles.personName}>{o.label}</span>
                <Button
                  className={styles.draftRemove}
                  variant="tertiary"
                  intent="neutral"
                  size="m"
                  iconOnly={<Icon svg={multiplySvg} />}
                  aria-label={`Remove ${o.label}`}
                  onClick={() => setAssignees(a => a.filter(x => x !== id))}
                />
              </li>
            )
          })}
        </ul>
      )}
      {kind === 'survey' && (
        <div className={styles.checkRow}>
          <Checkbox label="Anonymous responses" disabled={!hasAssignee} />
        </div>
      )}
    </section>
  )

  const dueField = (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>Due date</h3>
      <DatePicker variant="no-border" size="m" placeholder="Set due date" value={due} onChange={setDue} />
    </section>
  )

  const descField = (title: string, placeholder: string) => (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>{title}</h3>
      <TextField
        multiline
        variant="no-border"
        size="m"
        placeholder={placeholder}
        value={description}
        onChange={e => setDescription(e.target.value)}
        aria-label={title}
      />
    </section>
  )

  const upload = (
    <div className={styles.upload}>
      <span>Upload document or drag and drop</span>
      <Button variant="secondary" intent="neutral" size="m">Upload</Button>
    </div>
  )

  return (
    <div className={styles.details}>
      {kind === 'signature' && (
        <section className={styles.attachments}>
          <h3 className={styles.sectionTitle}>Document to sign</h3>
          {upload}
        </section>
      )}

      <div className={styles.form}>
        {userField(kind === 'signature' ? 'Signer' : 'Assignee')}
        {dueField}
        {kind === 'action' && (
          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>Linked to</h3>
            <div className={styles.linkedFields}>
              <Autocomplete
                variant="no-border"
                clearable
                options={meetings.map(m => ({ value: m, label: m }))}
                value={meeting}
                placeholder="Choose meeting"
                aria-label="Meeting"
                onChange={v => { setMeeting(v as string); setAgendaItem('') }}
              />
              {meeting && (
                <Autocomplete
                  variant="no-border"
                  clearable
                  options={AGENDA_OPTIONS}
                  value={agendaItem}
                  placeholder="Choose agenda item"
                  aria-label="Agenda item"
                  onChange={v => setAgendaItem(v as string)}
                />
              )}
            </div>
          </section>
        )}
        {kind === 'action' && descField('Description', 'Add details about task')}
        {kind === 'signature' && descField('Description', 'Add any details')}
        {kind === 'survey' && descField('Additional information', 'Add any extra details and context')}
      </div>

      {kind === 'action' && (
        <section className={styles.attachments}>
          <h3 className={styles.sectionTitle}>Attachments</h3>
          {upload}
        </section>
      )}
    </div>
  )
}

export default ActionLogTab
