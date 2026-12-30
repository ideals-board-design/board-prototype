/* TemplateFlow — Test versions › Template meeting minutes (manual concept).

   Figma: Meetings › "Meeting Minutes Templates — Manual template concept"
   (node 34717:421294), steps 0–6:
     0  Minutes ••• › Apply template           (MinutesTab footer menu)
     1  Apply template modal                   → ApplyTemplateModal
     2  Create template modal                  → CreateTemplateModal
     2a–2d  Upload a file → AI generates         → CreateTemplateModal (steps)
     3  Template builder (insert fields)       → TemplateBuilder
     4  Agenda block: layout / parts in place  → AgendaBlockEditor (block toolbar)
     5  Save / Save and apply                  → TemplateBuilder footer

   Editor (Figma Section 10, Variant B 34810:1091352): left panel to drag
   fields and blocks from, WYSIWYG agenda block with a floating toolbar,
   field settings popover (what to print when empty), and a preview that
   highlights the selected line.
     6  Minutes rendered from the template     → TemplateDocument */

import { useEffect, useRef, useState, type DragEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import { Modal } from '../../components/Modal/Modal'
import { Button } from '../../components/Button/Button'
import { Radio } from '../../components/Radio/Radio'
import { Checkbox } from '../../components/Checkbox/Checkbox'
import { SegmentControl } from '../../components/SegmentControl/SegmentControl'
import { TextField } from '../../components/TextField/TextField'
import { Tooltip } from '../../components/Tooltip/Tooltip'
import { Banner } from '../../components/Banner/Banner'
import { importTemplate, type ImportResult } from './docImport'
import { PeopleLine, PeopleProvider, isPeopleKey, type PeopleKey } from './PeopleChips'
import { ActionMenu } from '../../meeting/ActionMenu'
import { EditorToolbar } from '../../meeting/editor/EditorToolbar'
import { actions } from '../../icons/actions'
import { arrows } from '../../icons/arrows'
import { files } from '../../icons/files'
import { fileFormat } from '../../icons/fileFormat'
import { dateTime } from '../../icons/dateTime'
import { editor } from '../../icons/editor'
import { functional } from '../../icons/functional'
import { condition } from '../../icons/condition'
import {
  ACTION_COLUMNS, ACTION_DEFAULT, SIGNATURE_DEFAULT, AGENDA_LAYOUTS, AGENDA_PARTS, ATTENDANCE_DEFAULT, ATTENDANCE_OPTIONS, EMPTY_OPTIONS, EMPTY_TEXT, FIELDS, FIELD_DESC, SAMPLE_MEETING, THIS_MEETING, fieldLabel, starterLines, uid,
  type ActionColumn, type ActionsLayout, type SignatureEntry, type SignatureLayout, type AgendaConfig, type AgendaPart, type AttendanceLayout, type EmptyMode, type FieldKey, type LinePart, type MeetingData, type MinutesTemplate, type TemplateLine,
} from './templateData'
import styles from './TemplateFlow.module.css'

const svg = (set: { name: string; svg: string }[], name: string) => set.find(i => i.name === name)!.svg

const ICON = {
  back:     svg(arrows, 'angle-left-b'),
  close:    svg(actions, 'multiply'),
  edit:     svg(actions, 'edit-alt'),
  plus:     svg(actions, 'plus'),
  check:    svg(actions, 'check-circle'),
  tick:     svg(condition, 'check'),
  chevron:  svg(arrows, 'angle-down-fill'),
  trash:    svg(actions, 'trash-alt'),
  settings: svg(actions, 'settings'),
  blank:    svg(files, 'file-empty'),
  copy:     svg(actions, 'copy'),
  meeting:  svg(dateTime, 'calender'),
  table:    svg(files, 'table'),
  paras:    svg(editor, 'align-justify'),
  outline:  svg(editor, 'list-ol-alt'),
  agenda:   svg(files, 'agenda'),
  heading:  svg(editor, 'formating-on'),
  drag:     svg(functional, 'drag'),
  text:     svg(editor, 'align-left'),
  upload:   svg(files, 'file-upload'),
  uploadBtn: svg(actions, 'upload-alt'),
  file:     svg(files, 'file-default'),
  loader:   svg(condition, 'loader-round'),
}

function Icon({ html, className }: { html: string; className?: string }) {
  return <span className={`${styles.icon} ${className ?? ''}`} aria-hidden dangerouslySetInnerHTML={{ __html: html }} />
}

/* ------------------------------------------------------------ field chip */

/* Mirrors Figma «Template field chip» (Minutes template editor · Components):
   Default — dashed border · Hover — 1px ring · Selected (focus) — solid border,
   ring and × · Remove hover — tooltip “Remove”. */
function FieldChip({ field, onRemove, settings, active }: { field: FieldKey; onRemove?: () => void; settings?: ReactNode; active?: boolean }) {
  return (
    <span className={`${styles.chip} ${active ? styles.chipActive : ''}`} contentEditable={false} tabIndex={onRemove ? 0 : undefined}
      onKeyDown={e => { if (onRemove && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); onRemove() } }}>
      {fieldLabel(field)}
      {onRemove && (
        <Tooltip label="Remove" position="top">
          <button type="button" className={styles.chipRemove} onClick={onRemove} aria-label={`Remove ${fieldLabel(field)} field`}>
            <Icon html={ICON.close} />
          </button>
        </Tooltip>
      )}
      {/* settings popover — visible while the chip (or something in it) has focus */}
      {settings && <span className={styles.chipPopover} role="dialog" aria-label={`${fieldLabel(field)} field settings`}>{settings}</span>}
    </span>
  )
}

/* A chip inside the agenda block: not focusable on its own, the block is. */
function StaticChip({ label }: { label: string }) {
  return <span className={`${styles.chip} ${styles.chipStatic}`}>{label}</span>
}

/* Field settings (Figma Variant B · B7): what the field is, its value in this
   meeting, and what to print when the meeting has no value. */
/* Removing the field is the chip's own ×, so the popover has no Remove button. */
function FieldSettings({ name, field, value, mode, onMode }: {
  name: string; field: FieldKey; value: string; mode: EmptyMode; onMode: (m: EmptyMode) => void
}) {
  return (
    <>
      <span className={styles.popHead}>
        <span className={styles.popTitle}>{fieldLabel(field)}</span>
        <span className={styles.popDesc}>{FIELD_DESC[field] ? `${FIELD_DESC[field]}. ` : ''}In this meeting: {value || 'empty'}</span>
      </span>
      <span className={styles.popGroup}>
        <span className={styles.popLabel}>If there is no data</span>
        {EMPTY_OPTIONS.map(o => (
          <Radio key={o.key} name={name} label={o.label} checked={mode === o.key} onChange={() => onMode(o.key)} />
        ))}
      </span>
    </>
  )
}

/* value a field prints in the document, or null when it is hidden */
const printed = (p: LinePart, value: string) => {
  if (value) return value
  const mode = p.empty ?? 'dash'
  return mode === 'hide' ? null : mode === 'dash' ? '—' : EMPTY_TEXT
}

/* ------------------------------------------------- rendered minutes (doc) */

function AgendaItems({ config, meeting }: { config: AgendaConfig; meeting: MeetingData }) {
  const parts = config.parts.map(k => AGENDA_PARTS.find(p => p.key === k)!)
  const value = (item: MeetingData['agenda'][number], key: AgendaPart) => {
    if (key === 'votes') return item.votes ? `For: ${item.votes.for}   Against: ${item.votes.against}   Abstained: ${item.votes.abstained}` : 'For:   Against:   Abstained:'
    return item[key] || ' '
  }
  const label = (key: AgendaPart) => (key === 'votes' ? 'Vote' : AGENDA_PARTS.find(p => p.key === key)!.label)

  if (config.layout === 'outline') {
    return (
      <ol className={styles.outline}>
        {meeting.agenda.map(item => (
          <li key={item.title}>
            <span className={styles.outlineTitle}>{item.title}</span>
            {parts.length > 0 && (
              <ul>{parts.map(p => <li key={p.key}><strong>{label(p.key)}:</strong> {value(item, p.key)}</li>)}</ul>
            )}
          </li>
        ))}
      </ol>
    )
  }
  return (
    <>
      {meeting.agenda.map((item, i) => (
        <div key={item.title} className={styles.agendaItem}>
          <h3 className={styles.itemTitle}>{i + 1}. {item.title}</h3>
          {config.layout === 'table' ? (
            parts.length > 0 && (
              <table className={styles.itemTable}>
                <tbody>
                  {parts.map(p => (
                    <tr key={p.key}><th>{label(p.key)}</th><td>{value(item, p.key)}</td></tr>
                  ))}
                </tbody>
              </table>
            )
          ) : (
            parts.map(p => <p key={p.key} className={styles.docPara}><strong>{label(p.key)}.</strong> {value(item, p.key)}</p>)
          )}
        </div>
      ))}
    </>
  )
}

/* `interactive` (the real minutes, not a preview): attendee names become
   movable chips — see PeopleChips. */
export function TemplateDocument({ template, meeting, compact, highlightId, interactive }: { template: MinutesTemplate; meeting: MeetingData; compact?: boolean; highlightId?: string | null; interactive?: boolean }) {
  const v = (f: FieldKey) => meeting.fields[f]
  const people = interactive !== undefined   // the real minutes: names come from the shared store
  const movable = (f: FieldKey) => people && isPeopleKey(f)
  const doc = (
    <div className={`${styles.document} ${compact ? styles.compact : ''}`}>
      {template.lines.map(line => {
        const node = renderLine(line)
        return node && line.id === highlightId ? <div key={line.id} className={styles.docHighlight}>{node}</div> : node
      })}
    </div>
  )
  if (!people) return doc
  return (
    <PeopleProvider values={{ present: v('present'), inAttendance: v('inAttendance'), apologies: v('apologies') }} others={[v('chair'), v('secretary')]}>
      {doc}
    </PeopleProvider>
  )

  function renderLine(line: TemplateLine): ReactNode {
        switch (line.kind) {
          case 'heading':
            return <h1 key={line.id} className={styles.docTitle}>{[line.text, line.field ? v(line.field) : ''].filter(Boolean).join(' ')}</h1>
          case 'fields': {
            // movable attendee lines stay visible even when empty, so names can be dropped there
            const shown = line.parts.map(p => ({ p, text: printed(p, v(p.field)) })).filter(x => x.text !== null || movable(x.p.field))
            if (shown.length === 0) return null
            return (
              <p key={line.id} className={styles.docPara}>
                {shown.map(({ p, text }, i) => (
                  <span key={i} className={styles.docPart}><strong>{p.label}</strong> {movable(p.field) ? <PeopleLine field={p.field as PeopleKey} readOnly={!interactive} /> : text}</span>
                ))}
              </p>
            )
          }
          case 'section':
            return <h2 key={line.id} className={styles.docSection}>{line.text}</h2>
          case 'text':
            return <p key={line.id} className={styles.docPara}>{line.text}</p>
          case 'signature': {
            const rows = (line.lines ?? SIGNATURE_DEFAULT).filter(e => e.kind === 'date' || e.label)
            if (rows.length === 0) return null
            return (
              <div key={line.id} className={line.layout === 'stacked' ? styles.signStacked : styles.signRow}>
                {rows.map(e => <span key={e.id} className={styles.docPara}>{signText(e)}</span>)}
              </div>
            )
          }
          case 'agenda':
            return <AgendaItems key={line.id} config={template.agenda} meeting={meeting} />
          case 'attendance': {
            const rows = line.rows ?? ATTENDANCE_DEFAULT
            if (line.layout === 'lines') return (
              <div key={line.id} className={styles.document}>
                {rows.map(f => <p key={f} className={styles.docPara}><strong>{fieldLabel(f)}:</strong> {movable(f) ? <PeopleLine field={f as PeopleKey} readOnly={!interactive} /> : v(f) || '—'}</p>)}
              </div>
            )
            return (
              <table key={line.id} className={styles.itemTable}>
                <tbody>
                  {rows.map(f => <tr key={f}><th>{fieldLabel(f)}</th><td>{movable(f) ? <PeopleLine field={f as PeopleKey} readOnly={!interactive} /> : v(f) || '—'}</td></tr>)}
                </tbody>
              </table>
            )
          }
          case 'actions': {
            const cols = line.columns ?? ACTION_DEFAULT
            const rows = actionRows(meeting)
            const cell = (row: ReturnType<typeof actionRows>[number], c: ActionColumn) => row[c] || '—'
            if (cols.length === 0) return null
            if (line.layout === 'list') return (
              <ul key={line.id} className={styles.docList}>
                {rows.length === 0 ? <li>No action items</li> : rows.map((row, i) => (
                  <li key={i}>{cols.map((c, j) => <span key={c}>{j > 0 && ' · '}{c === 'action' ? cell(row, c) : <><strong>{colLabel(c)}:</strong> {cell(row, c)}</>}</span>)}</li>
                ))}
              </ul>
            )
            return (
              <table key={line.id} className={styles.itemTable}>
                <thead><tr>{cols.map(c => <th key={c} className={styles.colHead}>{colLabel(c)}</th>)}</tr></thead>
                <tbody>
                  {rows.length === 0
                    ? <tr><td colSpan={cols.length}>No action items</td></tr>
                    : rows.map((row, i) => <tr key={i}>{cols.map(c => <td key={c}>{cell(row, c)}</td>)}</tr>)}
                </tbody>
              </table>
            )
          }
        }
        return null
  }
}


const signText = (e: SignatureEntry) => (e.kind === 'date' ? `${e.label || 'Date'}: ………………` : `Signed: ……………… (${e.label})`)

/* every action item of the meeting, from all agenda items ("Action — Owner") */
const actionRows = (meeting: MeetingData) => meeting.agenda
  .filter(a => a.actions && a.actions !== '—')
  .map(a => { const [action, owner] = a.actions.split(' — '); return { action, owner: owner ?? '', due: '', item: a.title } })
const colLabel = (c: ActionColumn) => ACTION_COLUMNS.find(x => x.key === c)!.label

/* ------------------------------------------------- 1 · Apply template */

export function ApplyTemplateModal({ open, templates, initialId, onClose, onApply, onCreate, onSelect, onEdit, onDelete }: {
  open: boolean
  onEdit?: (t: MinutesTemplate) => void
  onDelete?: (t: MinutesTemplate) => void
  onSelect?: (id: string) => void
  templates: MinutesTemplate[]
  initialId?: string
  onClose: () => void
  onApply: (t: MinutesTemplate) => void
  onCreate: () => void
}) {
  const [selectedId, setSelectedId] = useState<string | undefined>(initialId ?? templates[0]?.id)
  const selected = templates.find(t => t.id === selectedId) ?? templates[0]
  const groups: { title: string; items: MinutesTemplate[] }[] = [
    { title: 'Default templates', items: templates.filter(t => t.group === 'default') },
    { title: 'My templates',      items: templates.filter(t => t.group === 'mine') },
  ]

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Apply template"
      width={1080}
      className={styles.applyModal}
      footer={
        <div className={styles.footerSplit}>
          <Button variant="secondary" intent="neutral" size="m" iconLeft={<Icon html={ICON.plus} />} onClick={onCreate}>Create template</Button>
          <div className={styles.footerRight}>
            <Button variant="secondary" intent="neutral" size="m" onClick={onClose}>Cancel</Button>
            <Button variant="primary" size="m" disabled={!selected} onClick={() => selected && onApply(selected)}>Apply</Button>
          </div>
        </div>
      }
    >
      <div className={styles.applyBody}>
        <div className={styles.templateList}>
          {groups.map(g => (
            <div key={g.title} className={styles.listGroup}>
              <div className={styles.groupLabel}>{g.title}</div>
              {g.items.length === 0 && <div className={styles.listEmpty}>No templates yet</div>}
              {g.items.map(t => (
                <div key={t.id} className={`${styles.listRow} ${t.id === selected?.id ? styles.listItemSelected : ''}`}>
                  <button
                    type="button"
                    className={styles.listItem}
                    onClick={() => { setSelectedId(t.id); onSelect?.(t.id) }}
                    onDoubleClick={() => onApply(t)}
                  >
                    {t.name}
                  </button>
                  {t.group === 'mine' && (onEdit || onDelete) && (
                    <ActionMenu
                      className={styles.rowMenu}
                      size="s"
                      ariaLabel={`${t.name} actions`}
                      items={[
                        ...(onEdit ? [{ key: 'edit', label: 'Edit', icon: ICON.edit, onSelect: () => onEdit(t) }] : []),
                        ...(onDelete ? [{ key: 'delete', label: 'Delete', icon: ICON.trash, danger: true, onSelect: () => {
                          if (t.id === selectedId) setSelectedId(templates.find(x => x.id !== t.id)?.id)
                          onDelete(t)
                        } }] : []),
                      ]}
                    />
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className={styles.templatePreview}>
          {selected && (
            <>
              <div className={styles.previewHead}>
                <div className={styles.previewName}>{selected.name}</div>
                <div className={styles.previewDesc}>{selected.description}</div>
              </div>
              <div className={styles.previewPage}>
                <TemplateDocument template={selected} meeting={SAMPLE_MEETING} compact />
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------- 2 · Create template */

export type CreateKind = 'blank' | 'template' | 'meeting' | 'upload'

const CREATE_OPTIONS: { key: CreateKind; title: string; desc: string; icon: string }[] = [
  { key: 'blank',    title: 'Blank template',         desc: 'Start with an empty document.',                  icon: ICON.blank },
  { key: 'template', title: 'From existing template', desc: 'Use one of our templates as a starting point.',  icon: ICON.copy },
  { key: 'meeting',  title: 'From existing meeting',  desc: 'Save the structure of a meeting as a template.', icon: ICON.meeting },
  { key: 'upload',   title: 'Upload a file',          desc: 'Upload a document and AI turns it into a template.', icon: ICON.upload },
]

/* Upload flow (Figma steps 2a–2d): pick "Upload a file" → Continue →
   choose / drop a file → Create template → AI generating → builder. */
type CreateStep = 'choose' | 'upload' | 'generating'
const ACCEPT = '.pdf,.docx,.txt,.md,.rtf'
const GENERATE_MS = 2200

/* file-format icon by extension (DS fileFormat set) */
const FORMAT_BY_EXT: Record<string, string> = { pdf: 'pdf', doc: 'word', docx: 'word', rtf: 'word', txt: 'txt', md: 'txt' }
const formatIcon = (name: string) => {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  return (fileFormat.find(f => f.name === `format-${FORMAT_BY_EXT[ext]}`) ?? fileFormat.find(f => f.name === 'format-___')!).svg
}
/* the tail (last 10 characters, incl. the extension) never truncates */
const splitName = (name: string): [string, string] => (name.length > 16 ? [name.slice(0, -10), name.slice(-10)] : [name, ''])

export function CreateTemplateModal({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (kind: CreateKind, fileName?: string, imported?: ImportResult) => void }) {
  const [kind, setKind] = useState<CreateKind>('blank')
  const [step, setStep] = useState<CreateStep>('choose')
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const run = useRef(0)

  const next = (k: CreateKind) => (k === 'upload' ? setStep('upload') : onCreate(k))
  const pick = (f: File | undefined) => { if (f) { setFile(f); setError(null) } }
  /* reads the file for real (docImport) — the minimum delay keeps the
     "Generating…" state readable for small files */
  const generate = async () => {
    if (!file) return
    const id = ++run.current
    setStep('generating'); setError(null)
    try {
      const [result] = await Promise.all([importTemplate(file), new Promise(r => window.setTimeout(r, GENERATE_MS))])
      if (id === run.current) onCreate('upload', file.name, result)
    } catch (e) {
      if (id !== run.current) return
      setError(e instanceof Error ? e.message : 'We couldn’t read this file.')
      setStep('upload')
    }
  }
  const stopGenerating = () => { run.current++; setStep('upload') }
  const onDrop = (e: DragEvent) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files[0]) }

  if (step === 'generating') {
    return (
      <Modal
        open={open}
        onClose={() => { run.current++; onClose() }}
        title="Upload a file"
        footer={<div className={styles.footerRight}><Button variant="secondary" intent="neutral" size="m" onClick={stopGenerating}>Cancel</Button></div>}
      >
        <div className={styles.generating} role="status" aria-live="polite">
          <Icon html={ICON.loader} className={styles.generatingSpinner} />
          <p className={styles.generatingTitle}>Generating your template…</p>
          <p className={styles.optionDesc}>AI is reading {file?.name} and turning its structure into a template.</p>
        </div>
      </Modal>
    )
  }

  if (step === 'upload') {
    return (
      <Modal
        open={open}
        onClose={onClose}
        title="Upload a file"
        footer={
          <div className={styles.footerSplit}>
            <Button variant="tertiary" intent="neutral" size="m" iconLeft={<Icon html={ICON.back} />} onClick={() => setStep('choose')}>Back</Button>
            <div className={styles.footerRight}>
              <Button variant="secondary" intent="neutral" size="m" onClick={onClose}>Cancel</Button>
              <Button variant="primary" size="m" disabled={!file} onClick={generate}>Create template</Button>
            </div>
          </div>
        }
      >
        <div className={styles.uploadBody}>
          <p className={styles.uploadLede}>Upload past minutes or any document. AI uses its structure and headings to build a template you can edit.</p>
          {file ? (
            <div className={styles.fileRow} title={file.name}>
              <Icon html={formatIcon(file.name)} className={styles.fileIcon} />
              {/* long names are cut in the middle so the extension stays visible */}
              <span className={styles.fileName} aria-label={file.name}>
                <span className={styles.fileNameHead}>{splitName(file.name)[0]}</span>
                <span className={styles.fileNameTail}>{splitName(file.name)[1]}</span>
              </span>
              <Tooltip label="Remove file">
                <Button variant="tertiary" intent="neutral" size="s" iconOnly={<Icon html={ICON.close} />} aria-label="Remove file" onClick={() => { setFile(null); setError(null); if (input.current) input.current.value = '' }} />
              </Tooltip>
            </div>
          ) : (
            <div
              className={`${styles.drop} ${dragging ? styles.dropActive : ''}`}
              onDragEnter={e => { e.preventDefault(); setDragging(true) }}
              onDragOver={e => { e.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
            >
              <Icon html={ICON.upload} className={styles.dropIcon} />
              <p className={styles.dropLabel}>{dragging ? 'Release to upload' : 'Drag and drop a file here'}</p>
              <Button variant="secondary" intent="neutral" size="m" iconLeft={<Icon html={ICON.uploadBtn} />} onClick={() => input.current?.click()}>Choose file</Button>
            </div>
          )}
          <input ref={input} type="file" accept={ACCEPT} className={styles.fileInput} tabIndex={-1} aria-hidden onChange={e => pick(e.target.files?.[0])} />
          {error && <Banner state="error" message={error} />}
          {!file && <p className={styles.uploadHint}>PDF, DOCX or TXT, up to 20 MB.</p>}
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create template"
      footer={
        <div className={styles.footerRight}>
          <Button variant="secondary" intent="neutral" size="m" onClick={onClose}>Cancel</Button>
          <Button variant="primary" size="m" onClick={() => next(kind)}>{kind === 'upload' ? 'Continue' : 'Create'}</Button>
        </div>
      }
    >
      <div className={styles.optionList} role="radiogroup" aria-label="How to start">
        {CREATE_OPTIONS.map(o => (
          <label key={o.key} className={`${styles.optionCard} ${kind === o.key ? styles.optionSelected : ''}`}>
            <Icon html={o.icon} className={styles.optionIcon} />
            <span className={styles.optionText}>
              <span className={styles.optionTitle}>{o.title}</span>
              <span className={styles.optionDesc}>{o.desc}</span>
            </span>
            <Radio name="create-kind" checked={kind === o.key} onChange={() => setKind(o.key)} onDoubleClick={() => next(o.key)} />
          </label>
        ))}
      </div>
    </Modal>
  )
}

/* ------------------------------------------------- 3 · Template builder */

/* Inline-editable text: commits on blur so typing never re-renders mid-edit. */
/* Backspace in an empty line removes it — like any text editor, so text lines
   need no separate delete button. */
function EditableText({ value, placeholder, className, onCommit, onRemove }: { value: string; placeholder: string; className?: string; onCommit: (v: string) => void; onRemove?: () => void }) {
  return (
    <span
      className={`${styles.editable} ${className ?? ''}`}
      contentEditable
      suppressContentEditableWarning
      data-placeholder={placeholder}
      role="textbox"
      aria-label={placeholder}
      onBlur={e => onCommit(e.currentTarget.textContent ?? '')}
      onKeyDown={e => {
        if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() }
        if (onRemove && (e.key === 'Backspace' || e.key === 'Delete') && !e.currentTarget.textContent) { e.preventDefault(); onRemove() }
      }}
    >
      {value}
    </span>
  )
}

const partLabel = (k: AgendaPart) => (k === 'votes' ? 'Vote' : AGENDA_PARTS.find(p => p.key === k)!.label)
const LAYOUT_LABEL: Record<AgendaConfig['layout'], string> = { table: 'Table', paragraphs: 'Paragraphs', outline: 'Outline' }

/* Popover of a block: show / hide items with checkboxes, drag rows to reorder.
   Used for agenda parts and attendance rows. */
function OrderPopover<K extends string>({ title, options, selected, onChange }: {
  title: string; options: { key: K; label: string }[]; selected: K[]; onChange: (keys: K[]) => void
}) {
  const [order, setOrder] = useState<K[]>(() => [...selected, ...options.map(o => o.key).filter(k => !selected.includes(k))])
  const dragKey = useRef<K | null>(null)
  const commit = (o: K[], included: K[]) => { setOrder(o); onChange(o.filter(k => included.includes(k))) }
  const toggle = (k: K) => commit(order, selected.includes(k) ? selected.filter(x => x !== k) : [...selected, k])
  const moveTo = (target: K) => {
    const from = dragKey.current
    if (!from || from === target) return
    const o = order.filter(k => k !== from)
    o.splice(o.indexOf(target), 0, from)
    commit(o, selected)
  }
  return (
    <div className={styles.partsPopover} role="dialog" aria-label={title}>
      <div className={styles.popHead}>
        <span className={styles.popTitle}>{title}</span>
        <span className={styles.popDesc}>Drag to change the order</span>
      </div>
      <div className={styles.partsList}>
        {order.map(k => (
          <div
            key={k}
            className={styles.partRow}
            draggable
            onDragStart={e => { dragKey.current = k; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', k) }}
            onDragOver={e => { e.preventDefault(); moveTo(k) }}
            onDragEnd={() => { dragKey.current = null }}
          >
            <Icon html={ICON.drag} className={styles.dragHandle} />
            <Checkbox label={options.find(o => o.key === k)!.label} checked={selected.includes(k)} onChange={() => toggle(k)} />
          </div>
        ))}
      </div>
    </div>
  )
}

/* Floating toolbar of a selected block (Figma B6): Layout, a list popover, Remove. */
function BlockToolbar({ layouts, layout, onLayout, listLabel, popover, actions, removeLabel, onRemove }: {
  layouts: { id: string; label: string }[]; layout: string; onLayout: (id: string) => void
  listLabel?: string; popover?: ReactNode; actions?: ReactNode; removeLabel: string; onRemove: () => void
}) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLSpanElement>(null)
  /* the popover closes on a click anywhere outside it */
  useEffect(() => {
    if (!open) return
    const close = (e: globalThis.MouseEvent) => { if (!wrapRef.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])
  return (
    <div className={styles.blockToolbar} onMouseDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
      <span className={styles.blockToolbarLabel}>Layout</span>
      <SegmentControl size="s" items={layouts} value={layout} onChange={id => onLayout(String(id))} />
      <span className={styles.toolbarDivider} aria-hidden />
      {popover && (
        <span ref={wrapRef} className={styles.partsWrap}>
          <Button variant="tertiary" intent="neutral" size="s" iconLeft={<Icon html={ICON.settings} />} iconRight={<Icon html={ICON.chevron} />}
            aria-expanded={open} onClick={() => setOpen(o => !o)}>{listLabel}</Button>
          {open && popover}
        </span>
      )}
      {actions}
      <Tooltip label="Remove block" position="top">
        <Button variant="tertiary" intent="neutral" size="s" iconOnly={<Icon html={ICON.trash} />} aria-label={removeLabel} onClick={onRemove} />
      </Tooltip>
    </div>
  )
}

/* Attendance table block — same look and behaviour as the agenda block. */
const ATT_LAYOUTS = [{ id: 'table', label: 'Table' }, { id: 'lines', label: 'Lines' }]
function AttendanceBlockEditor({ layout, rows, selected, onChange, onRemove }: {
  layout: AttendanceLayout; rows: FieldKey[]; selected: boolean
  onChange: (patch: { layout?: AttendanceLayout; rows?: FieldKey[] }) => void; onRemove: () => void
}) {
  return (
    <div className={`${styles.agendaBlock} ${selected ? styles.agendaBlockSelected : ''}`} tabIndex={0} aria-label="Attendance table block"
      onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); onRemove() } }}>
      <span className={styles.agendaRepeat}>Attendance · names come from the meeting’s attendance</span>
      {rows.length === 0 && <span className={styles.agendaEmptyParts}>No rows selected — the block prints nothing.</span>}
      {layout === 'table' && rows.length > 0 && (
        <table className={styles.agendaTable}>
          <tbody>
            {rows.map(f => <tr key={f}><th>{fieldLabel(f)}</th><td><StaticChip label={fieldLabel(f)} /></td></tr>)}
          </tbody>
        </table>
      )}
      {layout === 'lines' && rows.map(f => (
        <span key={f} className={styles.agendaOutlineRow}><strong>{fieldLabel(f)}:</strong><StaticChip label={fieldLabel(f)} /></span>
      ))}
      {selected && (
        <BlockToolbar
          layouts={ATT_LAYOUTS}
          layout={layout}
          onLayout={id => onChange({ layout: id as AttendanceLayout })}
          listLabel="Rows"
          popover={<OrderPopover title="Show in the attendance" options={ATTENDANCE_OPTIONS.map(k => ({ key: k, label: fieldLabel(k) }))} selected={rows} onChange={keys => onChange({ rows: keys })} />}
          removeLabel="Remove attendance block"
          onRemove={onRemove}
        />
      )}
    </div>
  )
}

/* Signature lines block — same look and behaviour as the agenda block.
   Who signs is editable right in the line: a role or a person's name. An
   emptied line is removed with Backspace, like text. */
const SIGN_LAYOUTS = [{ id: 'row', label: 'Side by side' }, { id: 'stacked', label: 'Stacked' }]
function SignatureBlockEditor({ layout, lines, selected, onChange, onRemove }: {
  layout: SignatureLayout; lines: SignatureEntry[]; selected: boolean
  onChange: (patch: { layout?: SignatureLayout; lines?: SignatureEntry[] }) => void; onRemove: () => void
}) {
  const setLabel = (id: string, label: string) => onChange({ lines: lines.map(e => (e.id === id ? { ...e, label } : e)) })
  const drop = (id: string) => onChange({ lines: lines.filter(e => e.id !== id) })
  const blockRef = useRef<HTMLDivElement>(null)
  const add = (kind: SignatureEntry['kind']) => {
    onChange({ lines: [...lines, { id: uid('sign'), kind, label: kind === 'date' ? 'Date' : '' }] })
    /* put the caret into the new signer so it can be typed right away */
    if (kind === 'sign') requestAnimationFrame(() => {
      const eds = blockRef.current?.querySelectorAll<HTMLElement>('[contenteditable="true"]')
      eds?.[eds.length - 1]?.focus()
    })
  }
  const hasDate = lines.some(e => e.kind === 'date')
  return (
    <div ref={blockRef} className={`${styles.agendaBlock} ${selected ? styles.agendaBlockSelected : ''}`} tabIndex={0} aria-label="Signature lines block"
      onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); onRemove() } }}>
      <span className={styles.agendaRepeat}>Signature lines · type who signs: a role or a name</span>
      {lines.length === 0 && <span className={styles.agendaEmptyParts}>No lines — add a signer in the toolbar.</span>}
      <span className={layout === 'stacked' ? styles.signStacked : styles.signRow}>
        {lines.map(e => (
          <span key={e.id} className={styles.signLine}>
            {e.kind === 'sign' ? 'Signed: ……………… (' : ''}
            <EditableText value={e.label} placeholder={e.kind === 'sign' ? 'Role or name' : 'Date'} className={styles.signLabel}
              onCommit={v => setLabel(e.id, v.trim())} onRemove={() => drop(e.id)} />
            {e.kind === 'sign' ? ')' : ': ………………'}
          </span>
        ))}
      </span>
      {selected && (
        <BlockToolbar
          layouts={SIGN_LAYOUTS}
          layout={layout}
          onLayout={id => onChange({ layout: id as SignatureLayout })}
          actions={
            <>
              <Button variant="tertiary" intent="neutral" size="s" iconLeft={<Icon html={ICON.plus} />} onClick={() => add('sign')}>Signer</Button>
              {!hasDate && <Button variant="tertiary" intent="neutral" size="s" iconLeft={<Icon html={ICON.plus} />} onClick={() => add('date')}>Date line</Button>}
            </>
          }
          removeLabel="Remove signature lines block"
          onRemove={onRemove}
        />
      )}
    </div>
  )
}

/* Action items block — same look and behaviour as the agenda block. */
const ACT_LAYOUTS = [{ id: 'table', label: 'Table' }, { id: 'list', label: 'List' }]
function ActionsBlockEditor({ layout, columns, selected, onChange, onRemove }: {
  layout: ActionsLayout; columns: ActionColumn[]; selected: boolean
  onChange: (patch: { layout?: ActionsLayout; columns?: ActionColumn[] }) => void; onRemove: () => void
}) {
  return (
    <div className={`${styles.agendaBlock} ${selected ? styles.agendaBlockSelected : ''}`} tabIndex={0} aria-label="Action items block"
      onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); onRemove() } }}>
      <span className={styles.agendaRepeat}>Action items · one row for every action item of the meeting</span>
      {columns.length === 0 && <span className={styles.agendaEmptyParts}>No columns selected — the block prints nothing.</span>}
      {layout === 'table' && columns.length > 0 && (
        <table className={styles.agendaTable}>
          <thead><tr>{columns.map(c => <th key={c} className={styles.colHead}>{colLabel(c)}</th>)}</tr></thead>
          <tbody><tr>{columns.map(c => <td key={c}><StaticChip label={colLabel(c)} /></td>)}</tr></tbody>
        </table>
      )}
      {layout === 'list' && columns.length > 0 && (
        <span className={`${styles.agendaOutlineRow} ${styles.wrapRow}`}>
          <span className={styles.agendaOutlineNum}>•</span>
          {columns.map(c => <span key={c} className={styles.inlinePair}>{c !== 'action' && <strong>{colLabel(c)}:</strong>}<StaticChip label={colLabel(c)} /></span>)}
        </span>
      )}
      {selected && (
        <BlockToolbar
          layouts={ACT_LAYOUTS}
          layout={layout}
          onLayout={id => onChange({ layout: id as ActionsLayout })}
          listLabel="Columns"
          popover={<OrderPopover title="Show for each action item" options={ACTION_COLUMNS} selected={columns} onChange={keys => onChange({ columns: keys })} />}
          removeLabel="Remove action items block"
          onRemove={onRemove}
        />
      )}
    </div>
  )
}

/* WYSIWYG agenda block: shows the structure every agenda item will get. */
function AgendaBlockEditor({ config, selected, onChange, onRemove }: { config: AgendaConfig; selected: boolean; onChange: (c: AgendaConfig) => void; onRemove: () => void }) {
  return (
    <div className={`${styles.agendaBlock} ${selected ? styles.agendaBlockSelected : ''}`} tabIndex={0} aria-label="Agenda items block"
      onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); onRemove() } }}>
      <span className={styles.agendaRepeat}>Agenda items · repeats for every item on the agenda</span>
      <span className={styles.agendaItemHead}>1. <StaticChip label="Item title" /></span>
      {config.parts.length === 0 && <span className={styles.agendaEmptyParts}>No parts selected — only item titles will be printed.</span>}
      {config.layout === 'table' && config.parts.length > 0 && (
        <table className={styles.agendaTable}>
          <tbody>
            {config.parts.map(k => <tr key={k}><th>{partLabel(k)}</th><td><StaticChip label={AGENDA_PARTS.find(p => p.key === k)!.label} /></td></tr>)}
          </tbody>
        </table>
      )}
      {config.layout === 'paragraphs' && config.parts.map(k => (
        <span key={k} className={styles.agendaPara}><strong>{partLabel(k)}</strong><StaticChip label={AGENDA_PARTS.find(p => p.key === k)!.label} /></span>
      ))}
      {config.layout === 'outline' && config.parts.map((k, i) => (
        <span key={k} className={styles.agendaOutlineRow}><span className={styles.agendaOutlineNum}>1.{i + 1}</span><strong>{partLabel(k)}</strong><StaticChip label={AGENDA_PARTS.find(p => p.key === k)!.label} /></span>
      ))}
      {selected && (
        <BlockToolbar
          layouts={AGENDA_LAYOUTS.map(l => ({ id: l.key, label: LAYOUT_LABEL[l.key] }))}
          layout={config.layout}
          onLayout={id => onChange({ ...config, layout: id as AgendaConfig['layout'] })}
          listLabel="Parts"
          popover={<OrderPopover title="Show in each agenda item" options={AGENDA_PARTS.map(p => ({ key: p.key, label: p.label }))} selected={config.parts} onChange={parts => onChange({ ...config, parts })} />}
          removeLabel="Remove agenda items block"
          onRemove={onRemove}
        />
      )}
    </div>
  )
}

type BlockKind = 'agenda' | 'attendance' | 'actions' | 'section' | 'text' | 'signature'
type DragItem = { type: 'field'; key: FieldKey } | { type: 'block'; key: BlockKind }
const BLOCK_DESC: Record<BlockKind, string> = {
  agenda: 'Repeats for every item on the agenda',
  attendance: 'Present · In attendance · Apologies',
  actions: 'Action · Owner · Due date',
  signature: 'Signed: … (Chair)   Signed: … (Secretary)',
  section: 'A heading such as “Attendees”',
  text: 'Static text on every minutes',
}
const BLOCKS: { key: BlockKind; label: string }[] = [
  { key: 'agenda',     label: 'Agenda items' },
  { key: 'attendance', label: 'Attendance table' },
  { key: 'actions',    label: 'Action items table' },
  { key: 'signature',  label: 'Signature lines' },
  { key: 'section',    label: 'Section heading' },
  { key: 'text',       label: 'Paragraph' },
]

const PANEL_KEY = 'tpl-editor-panel'

export function TemplateBuilder({ initial, onBack, onClose, onSave }: {
  initial: MinutesTemplate
  onBack: () => void
  onClose?: () => void
  onSave: (t: MinutesTemplate, apply: boolean) => void
}) {
  const [tpl, setTpl] = useState<MinutesTemplate>(initial)
  const [selectedLine, setSelectedLine] = useState<string | null>(null)
  /* The left panel opens with the editor and stays open until the secretary
     closes it with the ▯ toolbar button; that choice is remembered. */
  const [panelOpen, setPanelOpenState] = useState(() => localStorage.getItem(PANEL_KEY) !== 'closed')
  const setPanelOpen = (fn: (o: boolean) => boolean) => setPanelOpenState(o => { const v = fn(o); localStorage.setItem(PANEL_KEY, v ? 'open' : 'closed'); return v })
  const [dragging, setDragging] = useState<string | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)
  const dragItem = useRef<DragItem | null>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  const ghostRef = useRef<HTMLDivElement>(null)
  const ghostLabel = useRef<HTMLSpanElement>(null)
  /* the chip just inserted from the panel shows as selected (Figma B5) */
  const [activeChip, setActiveChip] = useState<{ line: string; index: number } | null>(null)
  const ghostDesc = useRef<HTMLSpanElement>(null)
  const meeting = THIS_MEETING

  const hasAgenda = tpl.lines.some(l => l.kind === 'agenda')

  const setLines = (fn: (lines: TemplateLine[]) => TemplateLine[]) => setTpl(t => ({ ...t, lines: fn(t.lines) }))
  const updateLine = (id: string, patch: (l: TemplateLine) => TemplateLine) => setLines(ls => ls.map(l => (l.id === id ? patch(l) : l)))
  const removeLine = (id: string) => { setLines(ls => ls.filter(l => l.id !== id)); if (selectedLine === id) setSelectedLine(null) }
  const insertAfterSelected = (line: TemplateLine) => {
    setLines(ls => {
      const i = ls.findIndex(l => l.id === selectedLine)
      if (i < 0) return [...ls, line]
      return [...ls.slice(0, i + 1), line, ...ls.slice(i + 1)]
    })
    setSelectedLine(line.id)
  }

  const insertField = (field: FieldKey) => {
    const sel = tpl.lines.find(l => l.id === selectedLine)
    const part = { label: `${fieldLabel(field)}:`, field }
    if (sel?.kind === 'fields') { updateLine(sel.id, l => (l.kind === 'fields' ? { ...l, parts: [...l.parts, part] } : l)); setActiveChip({ line: sel.id, index: sel.parts.length }); return }
    if (sel?.kind === 'heading' && !sel.field) { updateLine(sel.id, l => (l.kind === 'heading' ? { ...l, field } : l)); return }
    const line: TemplateLine = { id: uid(), kind: 'fields', parts: [part] }
    insertAfterSelected(line)
    setActiveChip({ line: line.id, index: 0 })
  }
  const insertBlock = (kind: BlockKind) => {
    /* only one agenda block per template: the panel item then selects it */
    const existing = kind === 'agenda' ? tpl.lines.find(l => l.kind === 'agenda') : undefined
    if (existing) { setSelectedLine(existing.id); return }
    const line = lineFor({ type: 'block', key: kind })
    if (line) insertAfterSelected(line)
  }

  /* drag & drop from the left panel into a position in the document */
  const lineFor = (item: DragItem): TemplateLine | null => {
    if (item.type === 'field') return { id: uid(), kind: 'fields', parts: [{ label: `${fieldLabel(item.key)}:`, field: item.key }] }
    if (item.key === 'agenda') return hasAgenda ? null : { id: uid(), kind: 'agenda' }
    if (item.key === 'attendance') return { id: uid(), kind: 'attendance' }
    if (item.key === 'actions') return { id: uid(), kind: 'actions' }
    if (item.key === 'section') return { id: uid(), kind: 'section', text: 'New section' }
    if (item.key === 'signature') return { id: uid(), kind: 'signature', lines: SIGNATURE_DEFAULT.map(e => ({ ...e, id: uid('sign') })) }
    return { id: uid(), kind: 'text', text: '' }
  }
  const startDrag = (e: DragEvent, item: DragItem, label: string) => {
    dragItem.current = item
    e.dataTransfer.effectAllowed = 'copy'
    e.dataTransfer.setData('text/plain', label)
    if (ghostRef.current && ghostLabel.current && ghostDesc.current) {
      /* field → a chip, block → a card with what it contains (Figma B3 / B4) */
      ghostRef.current.className = `${styles.dragGhost} ${item.type === 'field' ? styles.dragGhostChip : styles.dragGhostBlock}`
      ghostLabel.current.textContent = label
      ghostDesc.current.textContent = item.type === 'block' ? BLOCK_DESC[item.key] : ''
      e.dataTransfer.setDragImage(ghostRef.current, 16, 14)
    }
    setDragging(item.key)
  }
  const endDrag = () => { dragItem.current = null; setDragging(null); setDropIndex(null) }
  const indexAt = (clientY: number) => {
    const rows = pageRef.current ? Array.from(pageRef.current.querySelectorAll<HTMLElement>('[data-line]')) : []
    const i = rows.findIndex(r => { const b = r.getBoundingClientRect(); return clientY < b.top + b.height / 2 })
    return i < 0 ? rows.length : i
  }
  const onPageDragOver = (e: DragEvent) => {
    if (!dragItem.current) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    const i = indexAt(e.clientY)
    if (i !== dropIndex) setDropIndex(i)
  }
  const onPageDragLeave = (e: DragEvent) => {
    if (!pageRef.current?.contains(e.relatedTarget as Node)) setDropIndex(null)
  }
  const onPageDrop = (e: DragEvent) => {
    e.preventDefault()
    const item = dragItem.current
    const line = item && lineFor(item)
    if (!line && item?.type === 'block' && item.key === 'agenda') insertBlock('agenda')
    if (line) {
      const i = indexAt(e.clientY)
      setLines(ls => [...ls.slice(0, i), line, ...ls.slice(i)])
      setSelectedLine(line.id)
      setActiveChip(line.kind === 'fields' ? { line: line.id, index: 0 } : null)
    }
    endDrag()
  }
  /* Clicking blank space on the page behaves like a text editor: the caret goes
     to the end of the nearest text on that line (or the closest line). */
  const onPageMouseDown = (e: ReactMouseEvent) => {
    const t = e.target as HTMLElement
    if (t.closest('[contenteditable="true"], button, [tabindex], a, input')) return
    const lines = [...(pageRef.current?.querySelectorAll<HTMLElement>('[data-line]') ?? [])]
    const line = t.closest<HTMLElement>('[data-line]') ?? lines.reduce<HTMLElement | null>((best, l) => {
      const r = l.getBoundingClientRect(), d = Math.abs(e.clientY - (r.top + r.height / 2))
      if (!best) return l
      const br = best.getBoundingClientRect()
      return d < Math.abs(e.clientY - (br.top + br.height / 2)) ? l : best
    }, null)
    const eds = [...(line?.querySelectorAll<HTMLElement>('[contenteditable="true"]') ?? [])]
    if (!eds.length) return
    const ed = [...eds].reverse().find(x => x.getBoundingClientRect().left <= e.clientX) ?? eds[0]
    e.preventDefault()
    ed.focus()
    const range = document.createRange(); range.selectNodeContents(ed); range.collapse(false)
    const sel = window.getSelection(); sel?.removeAllRanges(); sel?.addRange(range)
  }
  const dropMarker = (i: number) => dropIndex === i && <div key={`drop-${i}`} className={styles.dropIndicator} aria-hidden />

  const fieldGroups = (['Meeting details', 'Participants'] as const).map(g => ({ title: g, items: FIELDS.filter(f => f.group === g) }))
  const setPart = (lineId: string, i: number, patch: Partial<LinePart>) =>
    updateLine(lineId, l => (l.kind === 'fields' ? { ...l, parts: l.parts.map((x, j) => (j === i ? { ...x, ...patch } : x)) } : l))
  /* While dragging from the panel, the preview already shows the item where it
     will land (Figma B3 / B4), highlighted. */
  const dropLine = dropIndex !== null && dragItem.current ? lineFor(dragItem.current) : null
  const previewTpl = dropLine && dropIndex !== null
    ? { ...tpl, lines: [...tpl.lines.slice(0, dropIndex), { ...dropLine, id: 'drop-preview' }, ...tpl.lines.slice(dropIndex)] }
    : tpl
  const finalTpl = () => ({ ...tpl, name: tpl.name.trim() || 'Untitled template' })

  /* `current` — the agenda layout already used in the template: a tick instead
     of +, and a click selects the block. `addLabel` — tooltip of the + button. */
  const panelItem = (key: string, label: string, item: DragItem, onAdd: () => void, opts: { current?: boolean; addLabel?: string } = {}) => (
    <div
      key={key}
      className={`${styles.fieldItem} ${dragging === key ? styles.fieldItemDragging : ''}`}
      draggable={!opts.current}
      onDragStart={e => startDrag(e, item, label)}
      onDragEnd={endDrag}
    >
      <Icon html={ICON.drag} className={styles.dragHandle} />
      <span className={styles.fieldItemLabel}>{label}</span>
      {opts.current ? (
        <span className={styles.fieldItemCurrent}>
          <Tooltip label="In the template" position="top">
            <Button variant="tertiary" intent="neutral" size="s" iconOnly={<Icon html={ICON.tick} />} aria-label={`${label} — in the template, select it`} onClick={onAdd} />
          </Tooltip>
        </span>
      ) : (
        <span className={styles.fieldItemAdd}>
          <Tooltip label={opts.addLabel ?? 'Add'} position="top">
            <Button variant="tertiary" intent="neutral" size="s" iconOnly={<Icon html={ICON.plus} />} aria-label={`${opts.addLabel ?? 'Insert'} ${label}`} onClick={onAdd} />
          </Tooltip>
        </span>
      )}
    </div>
  )

  /* No hover trash on lines: chips have ×, blocks have Remove in their toolbar,
     text lines are deleted like text (Backspace in an empty line). */
  const lineRow = (line: TemplateLine, body: ReactNode) => (
    <div
      key={line.id}
      data-line
      className={`${styles.line} ${styles[`line_${line.kind}`]} ${selectedLine === line.id ? styles.lineSelected : ''}`}
      onMouseDown={() => setSelectedLine(line.id)}
    >
      <div className={styles.lineBody}>{body}</div>
    </div>
  )

  return (
    <div className={styles.builder} role="dialog" aria-modal="true" aria-label={`Template editor — ${tpl.name}`}>
      {/* header */}
      <header className={styles.topBar}>
        <Button variant="tertiary" intent="neutral" size="m" iconLeft={<Icon html={ICON.back} />} onClick={onBack}>Templates</Button>
        {/* template name — a regular bordered field (Figma B1–B10) */}
        <TextField
          size="m"
          className={styles.nameField}
          aria-label="Template name"
          placeholder="Untitled template"
          value={tpl.name}
          onChange={e => { const name = e.currentTarget.value; setTpl(t => ({ ...t, name })) }}
        />
        <div className={styles.topBarActions}>
          <Button variant="secondary" intent="neutral" size="m" onClick={() => onSave(finalTpl(), false)}>Save</Button>
          <Button variant="primary" size="m" onClick={() => onSave(finalTpl(), true)}>Save and apply</Button>
          <Tooltip label="Close" position="bottom">
            <Button variant="tertiary" intent="neutral" size="s" iconOnly={<Icon html={ICON.close} />} aria-label="Close editor" onClick={onClose ?? onBack} />
          </Tooltip>
        </div>
      </header>

      <div className={styles.columns}>
        {/* fields / blocks */}
        {panelOpen && (
          <aside className={styles.insertPanel} aria-label="Insert content">
            {fieldGroups.map(g => (
              <div key={g.title} className={styles.insertGroup}>
                <div className={styles.panelGroupLabel}>{g.title}</div>
                {g.items.map(f => panelItem(f.key, f.label, { type: 'field', key: f.key }, () => insertField(f.key)))}
              </div>
            ))}
            <div className={styles.insertGroup}>
              <div className={styles.panelGroupLabel}>Blocks</div>
              {BLOCKS.map(b => panelItem(b.key, b.label, { type: 'block', key: b.key }, () => insertBlock(b.key), b.key === 'agenda' && hasAgenda ? { current: true } : {}))}
            </div>
          </aside>
        )}

        <div className={styles.workArea}>
          <div className={styles.workColumns}>
            {/* editor */}
            <div className={styles.editorCol}>
              <EditorToolbar docRef={pageRef} contentsOpen={panelOpen} onToggleContents={() => setPanelOpen(o => !o)} />
              <main className={styles.editorCanvas} onMouseDown={e => { if (e.target === e.currentTarget) setSelectedLine(null) }}>
                <div
                  ref={pageRef}
                  className={styles.page}
                  onDragEnter={onPageDragOver}
                  onDragOver={onPageDragOver}
                  onDragLeave={onPageDragLeave}
                  onDrop={onPageDrop}
                  onMouseDown={e => { setActiveChip(null); onPageMouseDown(e) }}
                >
                  {tpl.lines.length === 0 && dropIndex === null && (
                    <div className={styles.pageEmpty}>The template is empty. Drag fields and blocks here from the left panel.</div>
                  )}
                  {tpl.lines.map((line, idx) => [dropMarker(idx), (() => {
                    switch (line.kind) {
                      case 'heading':
                        return lineRow(line, (
                          <>
                            <EditableText value={line.text} placeholder="Heading" className={styles.headingText}
                              onCommit={v => updateLine(line.id, l => (l.kind === 'heading' ? { ...l, text: v } : l))} />
                            {line.field && <FieldChip field={line.field} onRemove={() => updateLine(line.id, l => (l.kind === 'heading' ? { ...l, field: undefined } : l))} />}
                          </>
                        ))
                      case 'fields':
                        return lineRow(line, line.parts.map((p, i) => (
                          <span key={`${p.field}-${i}`} className={styles.part}>
                            <EditableText value={p.label} placeholder="Label" className={styles.partLabel}
                              onCommit={v => updateLine(line.id, l => (l.kind === 'fields' ? { ...l, parts: l.parts.map((x, j) => (j === i ? { ...x, label: v } : x)) } : l))} />
                            {(() => {
                              const remove = () => {
                                if (line.parts.length === 1) removeLine(line.id)
                                else updateLine(line.id, l => (l.kind === 'fields' ? { ...l, parts: l.parts.filter((_, j) => j !== i) } : l))
                              }
                              return (
                                <FieldChip field={p.field} onRemove={remove} active={activeChip?.line === line.id && activeChip.index === i} settings={
                                  <FieldSettings name={`empty-${line.id}-${i}`} field={p.field} value={meeting.fields[p.field]}
                                    mode={p.empty ?? 'dash'} onMode={m => setPart(line.id, i, { empty: m })} />
                                } />
                              )
                            })()}
                          </span>
                        )))
                      case 'section':
                        return lineRow(line, (
                          <EditableText value={line.text} placeholder="Section heading" className={styles.sectionText}
                            onCommit={v => updateLine(line.id, l => (l.kind === 'section' ? { ...l, text: v } : l))} onRemove={() => removeLine(line.id)} />
                        ))
                      case 'text':
                        return lineRow(line, (
                          <EditableText value={line.text} placeholder="Type static text…" className={styles.plainText}
                            onCommit={v => updateLine(line.id, l => (l.kind === 'text' ? { ...l, text: v } : l))} onRemove={() => removeLine(line.id)} />
                        ))
                      case 'signature':
                        return lineRow(line, (
                          <SignatureBlockEditor layout={line.layout ?? 'row'} lines={line.lines ?? SIGNATURE_DEFAULT} selected={selectedLine === line.id}
                            onChange={patch => updateLine(line.id, l => (l.kind === 'signature' ? { ...l, ...patch } : l))} onRemove={() => removeLine(line.id)} />
                        ))
                      case 'attendance':
                        return lineRow(line, (
                          <AttendanceBlockEditor layout={line.layout ?? 'table'} rows={line.rows ?? ATTENDANCE_DEFAULT} selected={selectedLine === line.id}
                            onChange={patch => updateLine(line.id, l => (l.kind === 'attendance' ? { ...l, ...patch } : l))} onRemove={() => removeLine(line.id)} />
                        ))
                      case 'actions':
                        return lineRow(line, (
                          <ActionsBlockEditor layout={line.layout ?? 'table'} columns={line.columns ?? ACTION_DEFAULT} selected={selectedLine === line.id}
                            onChange={patch => updateLine(line.id, l => (l.kind === 'actions' ? { ...l, ...patch } : l))} onRemove={() => removeLine(line.id)} />
                        ))
                      case 'agenda':
                        return lineRow(line, (
                          <AgendaBlockEditor config={tpl.agenda} selected={selectedLine === line.id}
                            onChange={c => setTpl(t => ({ ...t, agenda: c }))} onRemove={() => removeLine(line.id)} />
                        ))
                    }
                    return null
                  })()])}
                  {dropMarker(tpl.lines.length)}
                </div>
              </main>
            </div>

            {/* preview */}
            <aside className={styles.previewPanel} aria-label="Preview">
              <div className={styles.previewBar}>Preview</div>
              <div className={styles.previewScroll}>
                <div className={`${styles.previewPage} ${styles.previewSheet}`}>
                  <TemplateDocument template={previewTpl} meeting={meeting} compact highlightId={dropLine ? 'drop-preview' : selectedLine} />
                </div>
              </div>
            </aside>
          </div>

        </div>
      </div>

      {/* custom drag image — the "drag" state of a panel item */}
      <div ref={ghostRef} className={styles.dragGhost} aria-hidden>
        <span ref={ghostLabel} className={styles.dragGhostTitle} />
        <span ref={ghostDesc} className={styles.dragGhostDesc} />
      </div>

    </div>
  )
}

/* Template a "Create" choice starts from. */
export function newTemplate(kind: CreateKind, source?: MinutesTemplate, fileName?: string, imported?: ImportResult): MinutesTemplate {
  const base: MinutesTemplate = {
    id: uid('tpl'), name: 'Untitled template', description: 'Your custom template.', group: 'mine',
    lines: starterLines(), agenda: { layout: 'table', parts: ['discussion', 'resolution', 'votes'] },
  }
  if (kind === 'template' && source) {
    return { ...base, name: `Copy of ${source.name}`, description: source.description, lines: source.lines.map(l => ({ ...l, id: uid() })), agenda: { ...source.agenda } }
  }
  if (kind === 'upload') {
    const name = (fileName ?? 'Uploaded file').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')
    return { ...base, name: `${name} template`, description: `Generated by AI from ${fileName ?? 'an uploaded file'}.`, ...(imported && { lines: imported.lines, agenda: imported.agenda }) }
  }
  if (kind === 'meeting') return { ...base, name: 'Board of Directors template', description: 'Saved from the structure of Board of Directors / March 2026.' }
  return base
}
