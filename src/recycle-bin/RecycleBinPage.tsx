/* RecycleBinPage — Recycle bin prototype, two options:
   · mode=bulk   → row checkboxes + bulk toolbar (Figma 4901-12614)
   · mode=simple → no selection, row actions only, toolbar = Empty recycle bin (Figma 4937-15819)
   Mode comes from the URL: /recycle-bin.html?mode=bulk | ?mode=simple */

import { useRef, useState } from 'react'
import { SideNavigation, DEFAULT_NAV_ITEMS, type SideNavItem } from '../components/SideNavigation/SideNavigation'
import type { NavMenuItemKey } from '../components/SideNavigationItem/SideNavigationItem'
import { PageHeader }        from '../components/PageHeader/PageHeader'
import { Button }            from '../components/Button/Button'
import { Tooltip }           from '../components/Tooltip/Tooltip'
import { Search }            from '../components/Search/Search'
import { Modal }             from '../components/Modal/Modal'
import { EmptyState }        from '../components/EmptyState/EmptyState'
import { TableHeaderCell, TableCell } from '../components/TableCell/TableCell'
import { TableAvatarCell }   from '../components/TableAvatarCell/TableAvatarCell'
import { TableCheckboxCell } from '../components/TableCheckboxCell/TableCheckboxCell'
import { ToastContainer, type ToastContainerHandle } from '../components/ToastContainer/ToastContainer'
import { actions }    from '../icons/actions'
import { arrows }     from '../icons/arrows'
import { files }      from '../icons/files'
import { fileFormat } from '../icons/fileFormat'
import { INITIAL_ITEMS, DOCUMENTS_TREE, type BinItem, type ItemFormat, type FolderNode } from './data'
import { RestoreToModal } from './RestoreToModal'
import styles from './RecycleBinPage.module.css'

/* ── Mode ──────────────────────────────────────────────── */
const BULK = new URLSearchParams(window.location.search).get('mode') !== 'simple'

/* ── Icons ─────────────────────────────────────────────── */
const restoreSvg  = arrows.find(i => i.name === 'reset')!.svg
const downloadSvg = actions.find(i => i.name === 'download-alt')!.svg
const trashSvg    = actions.find(i => i.name === 'trash-alt')!.svg
const columnsSvg  = files.find(i => i.name === 'columns')!.svg

const FORMAT_ICON: Record<ItemFormat, string> = {
  folder: fileFormat.find(i => i.name === 'format-folder')!.svg,
  word:   fileFormat.find(i => i.name === 'format-word')!.svg,
  pdf:    fileFormat.find(i => i.name === 'format-pdf')!.svg,
  image:  fileFormat.find(i => i.name === 'format-jpg')!.svg,
  xlsx:   fileFormat.find(i => i.name === 'format-xlsx')!.svg,
  task:   fileFormat.find(i => i.name === 'format-txt')!.svg,
}

/* Column widths — Figma "Recycle bin row" (Name fills the rest) */
const COL_W = { checkbox: 36, from: 200, deletedOn: 150, deletedBy: 180, size: 100, addedOn: 130, actions: 52 }
const NAME_MIN = 300
/* Below this width the table scrolls horizontally instead of crushing Name */
const TABLE_MIN_W = NAME_MIN + COL_W.from + COL_W.deletedOn + COL_W.deletedBy + COL_W.size + COL_W.addedOn + COL_W.actions + (BULK ? COL_W.checkbox : 0)

const icon = (svg: string) => <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: svg }} />

/* ── SideNavigation config ─────────────────────────────── */
const NAV_ITEMS: SideNavItem[] = [
  ...DEFAULT_NAV_ITEMS.filter(i => i.key !== 'chats' && i.key !== 'settings' && i.key !== 'help'),
  { key: 'recycle-bin', label: 'Recycle bin' },
  ...DEFAULT_NAV_ITEMS.filter(i => i.key === 'settings' || i.key === 'help'),
]
const WORKSPACES = [{ id: 'star', name: 'STAR Enterprises', initials: 'ST', color: '#28a560' }]
const USER = {
  userSrc:   'https://i.pravatar.cc/64?img=47',
  userName:  'Olivia Thompson',
  userEmail: 'thompsonolivia@gmail.com',
}

/* ── Modal state ───────────────────────────────────────── */
type Dialog =
  | { kind: 'delete-one'; item: BinItem }
  | { kind: 'delete-selected'; ids: string[] }
  | { kind: 'empty' }
  | { kind: 'restore-all' }
  | { kind: 'name-taken'; item: BinItem; newName: string }
  | { kind: 'restore-to'; item: BinItem }
  | null

type SortDir = 'asc' | 'desc'

const quote = (s: string) => `“${s}”`

/* ── Component ─────────────────────────────────────────── */
export default function RecycleBinPage() {
  const [navItem,   setNavItem]   = useState<NavMenuItemKey>('recycle-bin')
  const [workspace, setWorkspace] = useState('star')

  const [items,      setItems]      = useState<BinItem[]>(INITIAL_ITEMS)
  const [search,     setSearch]     = useState('')
  const [sortDir,    setSortDir]    = useState<SortDir>('desc')
  const [selected,   setSelected]   = useState<Set<string>>(new Set())
  const [hoveredRow, setHoveredRow] = useState<string | null>(null)
  const [dialog,     setDialog]     = useState<Dialog>(null)
  /* Remembers user-created folders between "Restore to…" openings */
  const [tree,       setTree]       = useState<FolderNode[]>(DOCUMENTS_TREE)
  /* Items whose simulated first-restore failure already happened */
  const [failedOnce, setFailedOnce] = useState<Set<string>>(new Set())

  const toastRef = useRef<ToastContainerHandle>(null)
  const toast = (t: Parameters<ToastContainerHandle['add']>[0]) => toastRef.current?.add(t)

  const filtered = items.filter(r => r.name.toLowerCase().includes(search.trim().toLowerCase()))
  const sorted = [...filtered].sort((a, b) => {
    const cmp = a.deletedSort.localeCompare(b.deletedSort)
    return sortDir === 'asc' ? cmp : -cmp
  })

  const isEmpty      = items.length === 0
  const selectedIds  = [...selected].filter(id => items.some(i => i.id === id))
  const hasSelection = BULK && selectedIds.length > 0
  const allSelected  = sorted.length > 0 && sorted.every(r => selected.has(r.id))
  const someSelected = sorted.some(r => selected.has(r.id)) && !allSelected

  /* ── Helpers ─────────────────────────────────────────── */
  function removeItems(ids: string[]) {
    const drop = new Set(ids)
    setItems(rs => rs.filter(r => !drop.has(r.id)))
    setSelected(s => new Set([...s].filter(id => !drop.has(id))))
    setHoveredRow(null)
  }

  function toggleSelect(id: string) {
    setSelected(s => {
      const next = new Set(s)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function toggleSelectAll() {
    setSelected(allSelected ? new Set() : new Set(sorted.map(r => r.id)))
  }

  function restoredToast(name: string, location: string) {
    toast({
      state: 'success',
      message: `${quote(name)} restored to ${location}`,
      action: <Button variant="link" size="s" onClick={() => console.log('view', name)}>View</Button>,
    })
  }

  /* ── Restore (single item) — branches by the item's case ─ */
  function restoreItem(item: BinItem) {
    const c = item.restore
    if (c.kind === 'folder-gone' || c.kind === 'meeting-gone') { setDialog({ kind: 'restore-to', item }); return }
    if (c.kind === 'name-taken') { setDialog({ kind: 'name-taken', item, newName: c.newName }); return }
    if (c.kind === 'fail-once' && !failedOnce.has(item.id)) {
      setFailedOnce(s => new Set(s).add(item.id))
      toast({
        state: 'error',
        message: `Couldn’t restore ${quote(item.name)}. Try again.`,
        action: <Button variant="link" size="s" onClick={() => restoreItem({ ...item, restore: { kind: 'ok' } })}>Retry</Button>,
      })
      return
    }
    removeItems([item.id])
    restoredToast(item.name, item.deletedFrom)
  }

  function restoreSelected() {
    const ids = selectedIds
    if (ids.length === 1) { const it = items.find(i => i.id === ids[0]); if (it) restoreItem(it); return }
    removeItems(ids)
    toast({ state: 'success', message: `${ids.length} items restored to their original locations` })
  }

  function downloadItems(names: string[]) {
    toast({
      state: 'info',
      message: names.length === 1 ? `Preparing ${quote(names[0])} for download` : `Preparing ${names.length} items for download`,
    })
  }

  /* ── Dialog confirmations ────────────────────────────── */
  function confirmDialog() {
    if (!dialog) return
    switch (dialog.kind) {
      case 'delete-one':
        removeItems([dialog.item.id])
        toast({ state: 'success', message: `${quote(dialog.item.name)} deleted permanently` })
        break
      case 'delete-selected':
        removeItems(dialog.ids)
        toast({ state: 'success', message: `${dialog.ids.length} items deleted permanently` })
        break
      case 'empty':
        removeItems(items.map(i => i.id))
        toast({ state: 'success', message: 'Recycle bin emptied' })
        break
      case 'restore-all':
        removeItems(items.map(i => i.id))
        toast({ state: 'success', message: 'All items restored' })
        break
      case 'name-taken':
        removeItems([dialog.item.id])
        restoredToast(dialog.newName, dialog.item.deletedFrom)
        break
    }
    setDialog(null)
  }

  /* ── Confirmation dialog copy (Figma frames) ─────────── */
  function confirmCopy(): { title: string; body: string; cta: string; danger: boolean } | null {
    if (!dialog) return null
    switch (dialog.kind) {
      case 'delete-one':
        return { title: 'Delete permanently?', body: `${quote(dialog.item.name)} will be deleted forever. This action can’t be undone.`, cta: 'Delete permanently', danger: true }
      case 'delete-selected':
        return { title: `Delete ${dialog.ids.length} items permanently?`, body: 'The selected items will be deleted forever. This action can’t be undone.', cta: 'Delete permanently', danger: true }
      case 'empty':
        return { title: 'Empty recycle bin?', body: `All ${items.length} items will be deleted forever, including items from Documents, Meetings and Tasks. This action can’t be undone.`, cta: 'Empty recycle bin', danger: true }
      case 'restore-all':
        return { title: 'Restore all items?', body: `All ${items.length} items will be restored to their original locations. Items whose original location no longer exists will be restored to the root of their section.`, cta: 'Restore all', danger: false }
      case 'name-taken': {
        const loc = dialog.item.deletedFrom
        return { title: 'Name already in use', body: `An item named ${quote(dialog.item.name)} already exists in ${loc}. The restored item will be named ${quote(dialog.newName)}.`, cta: 'Restore', danger: false }
      }
      default:
        return null
    }
  }
  const copy = confirmCopy()

  function deleteSelected() {
    if (selectedIds.length === 1) {
      const it = items.find(i => i.id === selectedIds[0])
      if (it) setDialog({ kind: 'delete-one', item: it })
    } else {
      setDialog({ kind: 'delete-selected', ids: selectedIds })
    }
  }

  /* ── Row actions (hover) ─────────────────────────────── */
  function rowActions(row: BinItem) {
    return [
      { icon: restoreSvg, label: 'Restore', onClick: () => restoreItem(row) },
      ...(row.format === 'task' ? [] : [{ icon: downloadSvg, label: 'Download', onClick: () => downloadItems([row.name]) }]),
      { icon: trashSvg, label: 'Delete permanently', onClick: () => setDialog({ kind: 'delete-one', item: row }) },
    ]
  }

  /* ── Toolbar ─────────────────────────────────────────── */
  function renderToolbarActions() {
    if (hasSelection) {
      const selNames = items.filter(i => selected.has(i.id)).map(i => i.name)
      return (
        <>
          <Button iconLeft={icon(restoreSvg)} onClick={restoreSelected}>Restore</Button>
          <Button variant="secondary" intent="neutral" iconLeft={icon(downloadSvg)} onClick={() => downloadItems(selNames)}>Download</Button>
          <Button variant="secondary" intent="danger" iconLeft={icon(trashSvg)} onClick={deleteSelected}>Delete permanently</Button>
          <span className={styles.selectedCount}>{selectedIds.length} selected</span>
        </>
      )
    }
    return (
      <>
        {BULK && (
          <>
            <Button iconLeft={icon(restoreSvg)} disabled={isEmpty} onClick={() => setDialog({ kind: 'restore-all' })}>Restore all</Button>
            <Button variant="secondary" intent="neutral" iconLeft={icon(downloadSvg)} disabled={isEmpty} onClick={() => downloadItems(items.map(i => i.name))}>Download</Button>
          </>
        )}
        <Button variant="secondary" intent="danger" iconLeft={icon(trashSvg)} disabled={isEmpty} onClick={() => setDialog({ kind: 'empty' })}>Empty recycle bin</Button>
      </>
    )
  }

  /* ── Restore-to dialog copy ──────────────────────────── */
  function restoreToDescription(item: BinItem) {
    const c = item.restore
    if (c.kind === 'meeting-gone') {
      return `The meeting ${quote(c.meeting)} no longer exists. Choose a folder in Documents to restore the agenda item ${quote(item.name)}.`
    }
    if (c.kind === 'folder-gone') {
      return `The original folder ${quote(c.folder)} was deleted. Choose where to restore ${quote(item.name)}.`
    }
    return ''
  }

  return (
    <div className={styles.shell}>
      <SideNavigation
        workspaces={WORKSPACES}
        activeWorkspaceId={workspace}
        onWorkspaceSelect={setWorkspace}
        navItems={NAV_ITEMS}
        activeItem={navItem}
        onItemClick={setNavItem}
        {...USER}
        twoFaEnabled
        onProfileClick={() => console.log('profile')}
        onConnectionsClick={() => console.log('connections')}
        onLogoutClick={() => console.log('logout')}
      />

      <main className={styles.main}>
        <PageHeader title="Recycle bin" />

        {/* Toolbar */}
        <div className={styles.toolbar}>
          <div className={styles.toolbarLeft}>{renderToolbarActions()}</div>
          <Search
            size="m"
            placeholder="Search"
            value={search}
            onChange={setSearch}
            onClear={() => setSearch('')}
            filter
            className={styles.searchInput}
          />
        </div>

        {/* Content */}
        <div className={styles.tableScroll}>
          {isEmpty ? (
            <EmptyState
              className={styles.empty}
              illustration="folder-no-documents"
              title="Recycle bin is empty"
              description="Deleted documents, agenda items, tasks and other items will appear here."
            />
          ) : (
            <div className={styles.tableCard}>
              <table className={styles.table} style={{ minWidth: TABLE_MIN_W }}>
                <colgroup>
                  {BULK && <col style={{ width: COL_W.checkbox }} />}
                  <col />
                  <col style={{ width: COL_W.from }} />
                  <col style={{ width: COL_W.deletedOn }} />
                  <col style={{ width: COL_W.deletedBy }} />
                  <col style={{ width: COL_W.size }} />
                  <col style={{ width: COL_W.addedOn }} />
                  <col style={{ width: COL_W.actions }} />
                </colgroup>
                <thead>
                  <tr>
                    {BULK && (
                      <TableCheckboxCell
                        header
                        checked={allSelected}
                        indeterminate={someSelected}
                        onChange={toggleSelectAll}
                        disabled={sorted.length === 0}
                        aria-label="Select all"
                      />
                    )}
                    <TableHeaderCell>Name</TableHeaderCell>
                    <TableHeaderCell>Deleted from</TableHeaderCell>
                    <TableHeaderCell
                      sortable
                      sortDirection={sortDir}
                      onSort={() => setSortDir(d => d === 'desc' ? 'asc' : 'desc')}
                    >
                      Deleted on
                    </TableHeaderCell>
                    <TableHeaderCell>Deleted by</TableHeaderCell>
                    <TableHeaderCell>Size</TableHeaderCell>
                    <TableHeaderCell>Added on</TableHeaderCell>
                    <th className={styles.actionsTh}>
                      <Tooltip label="Columns" position="bottom">
                        <Button
                          variant="tertiary"
                          intent="neutral"
                          aria-label="Configure columns"
                          iconOnly={icon(columnsSvg)}
                          onClick={() => console.log('columns')}
                        />
                      </Tooltip>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map(row => {
                    const isSelected = BULK && selected.has(row.id)
                    const isHovered  = hoveredRow === row.id
                    return (
                      <tr
                        key={row.id}
                        className={[styles.row, isSelected ? styles.rowSelected : ''].filter(Boolean).join(' ')}
                        onMouseEnter={() => setHoveredRow(row.id)}
                        onMouseLeave={() => setHoveredRow(null)}
                      >
                        {BULK && (
                          <TableCheckboxCell
                            checked={isSelected}
                            onChange={() => toggleSelect(row.id)}
                            aria-label={`Select ${row.name}`}
                          />
                        )}
                        <TableCell className={styles.nameCell} icon={FORMAT_ICON[row.format]} truncate>{row.name}</TableCell>
                        <TableCell truncate>{row.deletedFrom}</TableCell>
                        <TableCell>{row.deletedOn}</TableCell>
                        <TableAvatarCell name={row.deletedBy} src={row.avatar} />
                        <TableCell>{row.size}</TableCell>
                        <TableCell>{row.addedOn}</TableCell>
                        <td className={styles.actionsTd}>
                          <div className={[styles.actionsOverlay, isHovered ? styles.actionsVisible : ''].filter(Boolean).join(' ')}>
                            {rowActions(row).map(a => (
                              <Tooltip key={a.label} label={a.label} position="top">
                                <Button
                                  variant="tertiary"
                                  intent="neutral"
                                  aria-label={`${a.label} ${row.name}`}
                                  iconOnly={icon(a.icon)}
                                  onClick={e => { e.stopPropagation(); a.onClick() }}
                                />
                              </Tooltip>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              {sorted.length === 0 && (
                <EmptyState
                  className={styles.noResults}
                  illustration="folder-no-results"
                  title="No results found"
                  description="Try a different search term, or clear the search to see all items."
                  action={<Button size="s" onClick={() => setSearch('')}>Clear search</Button>}
                />
              )}
            </div>
          )}
        </div>
      </main>

      {/* Confirmation dialogs */}
      <Modal
        open={!!copy}
        onClose={() => setDialog(null)}
        title={copy?.title ?? ''}
        footer={copy && (
          <>
            <Button variant="secondary" intent="neutral" onClick={() => setDialog(null)}>Cancel</Button>
            <Button intent={copy.danger ? 'danger' : 'default'} onClick={confirmDialog}>{copy.cta}</Button>
          </>
        )}
      >
        {copy && <p className={styles.modalText}>{copy.body}</p>}
      </Modal>

      {dialog?.kind === 'restore-to' && (
        <RestoreToModal
          key={dialog.item.id}
          open
          description={restoreToDescription(dialog.item)}
          tree={tree}
          onCancel={() => setDialog(null)}
          onRestore={(path, nextTree) => {
            setTree(nextTree)
            removeItems([dialog.item.id])
            restoredToast(dialog.item.name, path)
            setDialog(null)
          }}
        />
      )}

      <ToastContainer ref={toastRef} />
    </div>
  )
}
