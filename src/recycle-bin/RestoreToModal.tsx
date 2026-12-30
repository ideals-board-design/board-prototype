/* RestoreToModal — "Restore to…" folder picker
   Figma 4915-3792 (original folder deleted) · 4915-3842 (meeting no longer exists) */

import { useMemo, useState, type ReactNode } from 'react'
import { Modal }  from '../components/Modal/Modal'
import { Button } from '../components/Button/Button'
import { Search } from '../components/Search/Search'
import { arrows }     from '../icons/arrows'
import { files }      from '../icons/files'
import { fileFormat } from '../icons/fileFormat'
import type { FolderNode } from './data'
import styles from './RestoreToModal.module.css'

const chevronSvg    = arrows.find(i => i.name === 'angle-right-b')!.svg
const folderPlusSvg = files.find(i => i.name === 'folder-plus')!.svg
const folderSvg     = fileFormat.find(i => i.name === 'format-folder')!.svg

const ROOT_ID = 'root'

export interface RestoreToModalProps {
  open:        boolean
  description: ReactNode
  tree:        FolderNode[]
  onCancel:    () => void
  /** Called with the chosen folder path, e.g. "Documents / Law Issues / Regulations" */
  onRestore:   (path: string, tree: FolderNode[]) => void
}

/** Flatten the tree into [node, path, depth] for search + lookups. */
function flatten(nodes: FolderNode[], parents: string[] = [], depth = 1): { node: FolderNode; path: string[]; depth: number }[] {
  return nodes.flatMap(n => [
    { node: n, path: [...parents, n.name], depth },
    ...flatten(n.children ?? [], [...parents, n.name], depth + 1),
  ])
}

export function RestoreToModal({ open, description, tree: initialTree, onCancel, onRestore }: RestoreToModalProps) {
  const [tree,     setTree]     = useState<FolderNode[]>(initialTree)
  const [expanded, setExpanded] = useState<Set<string>>(new Set([ROOT_ID, 'f-fin', 'f-issues']))
  const [selected, setSelected] = useState<string | null>(null)
  const [query,    setQuery]    = useState('')

  const flat = useMemo(() => flatten(tree), [tree])
  const selectedPath = flat.find(f => f.node.id === selected)?.path

  function toggle(id: string) {
    setExpanded(s => {
      const next = new Set(s)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  /* Create folder → adds "New folder" inside the selected folder (or at the
     Documents root) and selects it. */
  function createFolder() {
    const id = `new-${Date.now()}`
    const fresh: FolderNode = { id, name: 'New folder' }
    function insert(nodes: FolderNode[]): FolderNode[] {
      return nodes.map(n => n.id === selected
        ? { ...n, children: [...(n.children ?? []), fresh] }
        : { ...n, children: n.children ? insert(n.children) : undefined })
    }
    setTree(t => selected ? insert(t) : [...t, fresh])
    if (selected) setExpanded(s => new Set(s).add(selected))
    setSelected(id)
    setQuery('')
  }

  function renderRow(node: FolderNode, depth: number, label: ReactNode = node.name) {
    const hasKids = !!node.children?.length
    const isOpen  = expanded.has(node.id)
    const isSel   = selected === node.id
    return (
      <div
        key={node.id}
        role="treeitem"
        aria-selected={isSel}
        aria-expanded={hasKids ? isOpen : undefined}
        tabIndex={0}
        className={[styles.row, isSel ? styles.rowSelected : ''].filter(Boolean).join(' ')}
        style={{ paddingLeft: `calc(var(--space-16) * ${depth})` }}
        onClick={() => setSelected(node.id)}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(node.id) } }}
      >
        {hasKids && !query ? (
          <button
            type="button"
            className={[styles.chevron, isOpen ? styles.chevronOpen : ''].filter(Boolean).join(' ')}
            aria-label={isOpen ? `Collapse ${node.name}` : `Expand ${node.name}`}
            onClick={e => { e.stopPropagation(); toggle(node.id) }}
            dangerouslySetInnerHTML={{ __html: chevronSvg }}
          />
        ) : <span className={styles.chevronSpacer} />}
        <span className={styles.folder} aria-hidden dangerouslySetInnerHTML={{ __html: folderSvg }} />
        <span className={styles.label}>{label}</span>
      </div>
    )
  }

  function renderTree(nodes: FolderNode[], depth: number): ReactNode[] {
    return nodes.flatMap(n => [
      renderRow(n, depth),
      ...(n.children && expanded.has(n.id) ? renderTree(n.children, depth + 1) : []),
    ])
  }

  const q = query.trim().toLowerCase()
  const matches = q ? flat.filter(f => f.node.name.toLowerCase().includes(q)) : []

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title="Restore to…"
      footer={
        <div className={styles.footer}>
          <Button
            variant="secondary"
            intent="neutral"
            iconLeft={<span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: folderPlusSvg }} />}
            onClick={createFolder}
          >
            Create folder
          </Button>
          <div className={styles.footerRight}>
            <Button variant="secondary" intent="neutral" onClick={onCancel}>Cancel</Button>
            <Button
              disabled={!selectedPath}
              onClick={() => selectedPath && onRestore(['Documents', ...selectedPath].join(' / '), tree)}
            >
              Restore
            </Button>
          </div>
        </div>
      }
    >
      <p className={styles.description}>{description}</p>
      <Search
        size="m"
        placeholder="Search"
        value={query}
        onChange={setQuery}
        onClear={() => setQuery('')}
        className={styles.search}
      />
      <div className={styles.tree} role="tree" aria-label="Documents folders">
        {q ? (
          matches.length
            ? matches.map(m => renderRow(m.node, 1, <>{m.node.name}<span className={styles.path}>{['Documents', ...m.path.slice(0, -1)].join(' / ')}</span></>))
            : <p className={styles.noResults}>No folders match “{query}”</p>
        ) : (
          <>
            {/* Documents root — context only, not a restore target */}
            <div className={[styles.row, styles.rowRoot].join(' ')} aria-disabled>
              <span className={[styles.chevron, styles.chevronOpen, styles.chevronMuted].join(' ')} aria-hidden dangerouslySetInnerHTML={{ __html: chevronSvg }} />
              <span className={styles.folder} aria-hidden dangerouslySetInnerHTML={{ __html: folderSvg }} />
              <span className={styles.label}>Documents</span>
            </div>
            {renderTree(tree, 2)}
          </>
        )}
      </div>
    </Modal>
  )
}

export default RestoreToModal
