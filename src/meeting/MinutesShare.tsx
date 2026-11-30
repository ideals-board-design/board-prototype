/* MinutesShare — Minutes → Share / Approve flow pieces.
   Figma: Share minutes 12970-220480, Approve minutes 12970-220814.

   Flow: Draft (editor + footer: Share · "…" · Reset)
         → Share modal → Shared (PDF viewer + "Shared N min ago" · Mark as approved · Unshare)
         → Approve modal → Approved ("Approved by … on …" · Edit approval info · Unshare). */

import { useState } from 'react'
import { Modal } from '../components/Modal/Modal'
import { Button } from '../components/Button/Button'
import { TextField } from '../components/TextField/TextField'
import { DatePicker } from '../components/DatePicker/DatePicker'
import { Autocomplete, type AutocompleteOption } from '../components/Autocomplete/Autocomplete'
import { Avatar } from '../components/Avatar/Avatar'
import { arrows } from '../icons/arrows'
import { actions } from '../icons/actions'
import { fileFormat } from '../icons/fileFormat'
import { condition } from '../icons/condition'
import { Icon } from './minutesControls'
import userPic1 from '../assets/user-profile-pic-1.png'
import userPic2 from '../assets/user-profile-pic-2.png'
import userPic3 from '../assets/user-profile-pic-3.png'
import styles from './MinutesShare.module.css'

const sidebarSvg  = actions.find(i => i.name === 'sidebar-opened')!.svg
const pdfSvg      = fileFormat.find(i => i.name === 'format-pdf')!.svg
const chevronSvg  = arrows.find(i => i.name === 'angle-down-big')!.svg
const prevSvg     = arrows.find(i => i.name === 'angle-left-b')!.svg
const nextSvg     = arrows.find(i => i.name === 'angle-right-b')!.svg
const zoomOutSvg  = actions.find(i => i.name === 'zoom-out')!.svg
const zoomInSvg   = actions.find(i => i.name === 'zoom-in')!.svg
const fitSvg      = actions.find(i => i.name === 'with-width')!.svg
const alertSvg    = condition.find(i => i.name === 'alert-triangle')!.svg
const downloadSvg = actions.find(i => i.name === 'download-alt')!.svg

export const DEFAULT_FILE_NAME = 'Star Enterprises - Board of Directors -March 8, 2026'

/* ------------------------------------------------------------------ approvers */

export interface Approver { id: string; name: string; src?: string }

export const APPROVERS: Approver[] = [
  { id: 'alexander', name: 'Alexander Anderson' },
  { id: 'bella',     name: 'Bella Martinez', src: userPic1 },
  { id: 'christopher', name: 'Christopher Lee' },
  { id: 'olivia',    name: 'Olivia Thompson', src: userPic2 },
  { id: 'sophia',    name: 'Sophia Anson', src: userPic3 },
  { id: 'joshua',    name: 'Joshua Taylor' },
]

export const approverById = (id: string) => APPROVERS.find(a => a.id === id) ?? APPROVERS[3]

const APPROVER_OPTIONS: AutocompleteOption[] = APPROVERS.map(a => ({
  value: a.id,
  label: a.name,
  avatar: a.src ? { src: a.src } : { initials: a.name[0] },
}))

/* ---------------------------------------------------------------- Share modal */

export function ShareModal({ open, onClose, onShare }: {
  open: boolean
  onClose: () => void
  onShare: (fileName: string) => void
}) {
  const [name, setName] = useState(DEFAULT_FILE_NAME)
  const submit = () => onShare(name.trim() || DEFAULT_FILE_NAME)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Share your meeting minutes"
      footer={
        <div className={styles.modalFooter}>
          <Button variant="secondary" intent="neutral" size="m" onClick={onClose}>Cancel</Button>
          <Button variant="primary" size="m" onClick={submit}>Share minutes</Button>
        </div>
      }
    >
      <div className={styles.modalBody}>
        <p className={styles.modalText}>All participants will be able to view the minutes, including restricted items.</p>
        {/* Figma uses a full-copy yellow notice here (the DS Banner clamps to 2 lines). */}
        <div className={styles.notice} role="alert">
          <span className={styles.noticeIcon}><Icon svg={alertSvg} /></span>
          Are you sure you want to share minutes? Your meeting has not yet concluded and will automatically end once you share the meeting minutes
        </div>
        <TextField label="Name your minutes file" value={name} onChange={e => setName(e.target.value)} />
      </div>
    </Modal>
  )
}

/* -------------------------------------------------------------- Approve modal */

export function ApproveModal({ open, onClose, onApprove, initialDate, initialApproverId, edit }: {
  open: boolean
  onClose: () => void
  onApprove: (date: Date, approverId: string) => void
  initialDate: Date
  initialApproverId: string
  edit?: boolean
}) {
  const [date, setDate] = useState<Date | null>(initialDate)
  const [approverId, setApproverId] = useState(initialApproverId)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={edit ? 'Edit approval info' : 'Mark minutes as approved'}
      footer={
        <div className={styles.modalFooter}>
          <Button variant="secondary" intent="neutral" size="m" onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            size="m"
            disabled={!date || !approverId}
            onClick={() => date && onApprove(date, approverId)}
          >
            {edit ? 'Save' : 'Mark as approved'}
          </Button>
        </div>
      }
    >
      <div className={styles.modalBody}>
        <DatePicker label="Approval date" format="long" value={date} onChange={setDate} placeholder="Select date" />
        <Autocomplete
          label="Approver"
          placeholder="Add approver"
          options={APPROVER_OPTIONS}
          value={approverId}
          clearable
          onChange={v => setApproverId(typeof v === 'string' ? v : v[0] ?? '')}
        />
      </div>
    </Modal>
  )
}

/* ---------------------------------------------------- Shared: PDF viewer bar */

export function PdfToolbar({ onDownload }: { onDownload: () => void }) {
  return (
    <div className={styles.pdfBar}>
      <button type="button" className={styles.toolBtn} aria-label="Toggle sidebar"><Icon svg={sidebarSvg} /></button>
      <button type="button" className={styles.fileSelect}>
        <span className={styles.fileIcon}><Icon svg={pdfSvg} /></span>
        Cover and agenda.pdf
        <span className={styles.chev}><Icon svg={chevronSvg} /></span>
      </button>
      <div className={styles.pager}>
        <button type="button" className={styles.toolBtn} aria-label="Previous page"><Icon svg={prevSvg} /></button>
        <span className={styles.pageBox}>1</span>
        <span className={styles.pageOf}>/ 7</span>
        <button type="button" className={styles.toolBtn} aria-label="Next page"><Icon svg={nextSvg} /></button>
      </div>
      <div className={styles.zoom}>
        <button type="button" className={styles.toolBtn} aria-label="Zoom out"><Icon svg={zoomOutSvg} /></button>
        <button type="button" className={styles.toolBtn} aria-label="Zoom in"><Icon svg={zoomInSvg} /></button>
        <button type="button" className={styles.toolBtn} aria-label="Fit to width"><Icon svg={fitSvg} /></button>
      </div>
      <Button variant="tertiary" intent="neutral" size="s" iconLeft={<Icon svg={downloadSvg} />} onClick={onDownload}>Download</Button>
    </div>
  )
}

/* ------------------------------------------------------- Status line (footer) */

export function SharedLine({ minutesAgo }: { minutesAgo: number }) {
  return <div className={styles.statusLine}>Shared {minutesAgo < 1 ? 'just now' : `${minutesAgo} min ago`}</div>
}

export function ApprovedLine({ approverId, date }: { approverId: string; date: Date }) {
  const a = approverById(approverId)
  return (
    <div className={styles.statusLine}>
      Approved by
      <span className={styles.approver}>
        <Avatar size="s" variant={a.src ? 'picture' : 'letters'} src={a.src} initials={a.name[0]} />
        {a.name}
      </span>
      on {date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
    </div>
  )
}
