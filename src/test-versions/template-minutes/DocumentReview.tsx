/* Document review flow for the minutes (Figma Meetings › "Minutes — Document
   review", section 34650-76713). Local to this test version — not DS.

   Footer "Request ▾" → Document review | Signature.
   Document review opens a drawer:
   - new        → Send review · Save as draft
   - draft      → Send review · delete
   - in progress→ Complete · Notify assignee · delete. Hovering a reviewer shows
                  Remove and "Complete for <name>"; "Completed n/m" in the label row.
   - completed  → Reopen · delete. Completed reviewers show a green check with
                  the completion date in a tooltip.
   Once a review exists, a status line above the footer shows its state, the
   reviewers and "Manage" (re-opens the drawer). */

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Drawer } from '../../components/Drawer/Drawer'
import { StickyFooter } from '../../components/StickyFooter/StickyFooter'
import { Button } from '../../components/Button/Button'
import { Tooltip } from '../../components/Tooltip/Tooltip'
import { Avatar } from '../../components/Avatar/Avatar'
import { AvatarsGroup } from '../../components/AvatarsGroup/AvatarsGroup'
import { BadgeStatus, type BadgeStatusType } from '../../components/BadgeStatus/BadgeStatus'
import { Autocomplete, type AutocompleteOption } from '../../components/Autocomplete/Autocomplete'
import { DatePicker } from '../../components/DatePicker/DatePicker'
import { TextArea } from '../../components/TextArea/TextArea'
import { actions } from '../../icons/actions'
import { arrows } from '../../icons/arrows'
import { condition } from '../../icons/condition'
import { files } from '../../icons/files'
import { fileFormat } from '../../icons/fileFormat'
import { users } from '../../icons/users'
import { APPROVERS, approverById } from '../../meeting/MinutesShare'
import { Icon } from '../../meeting/minutesControls'
import { MEETINGS } from './templateData'
import styles from './DocumentReview.module.css'

const reviewSvg    = users.find(i => i.name === 'user-check')!.svg
const signatureSvg = files.find(i => i.name === 'file-signature')!.svg
const angleUpSvg   = arrows.find(i => i.name === 'angle-up-fill')!.svg
const angleDownSvg = arrows.find(i => i.name === 'angle-down-fill')!.svg
const closeSvg     = actions.find(i => i.name === 'multiply')!.svg
const trashSvg     = actions.find(i => i.name === 'trash-alt')!.svg
const editSvg      = actions.find(i => i.name === 'edit-alt')!.svg
const checkSvg     = actions.find(i => i.name === 'check-circle')!.svg
const doneSvg      = condition.find(i => i.name === 'check-circle')!.svg
const linkSvg      = (fileFormat.find(i => i.name === 'format-link') ?? fileFormat[0]).svg

/* ------------------------------------------------------------------ model */

export type ReviewStatus = 'draft' | 'in-progress' | 'completed'

export interface Reviewer { id: string; completedAt?: Date }

export interface Review {
  status:      ReviewStatus
  reviewers:   Reviewer[]
  dueDate:     Date | null
  linkedTo:    string
  description: string
  attachment:  string
}

export const newReview = (meetingName: string): Review => ({
  status: 'draft',
  reviewers: [],
  dueDate: null,
  linkedTo: '',
  description: '',
  attachment: `Meeting minutes “${meetingName}”`,
})

const STATUS_BADGE: Record<ReviewStatus, { type: BadgeStatusType; label: string }> = {
  'draft':       { type: 'warning',  label: 'Draft' },
  'in-progress': { type: 'neutral',  label: 'In progress' },
  'completed':   { type: 'positive', label: 'Completed' },
}

const fmtDate = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

const PEOPLE_OPTIONS: AutocompleteOption[] = APPROVERS.map(a => ({
  value: a.id,
  label: a.name,
  avatar: a.src ? { src: a.src } : { initials: a.name[0] },
}))
const MEETING_OPTIONS: AutocompleteOption[] = MEETINGS.map(m => ({ value: m.id, label: m.fields.meetingName }))

const PersonAvatar = ({ id }: { id: string }) => {
  const p = approverById(id)
  return <Avatar size="s" variant={p.src ? 'picture' : 'letters'} src={p.src} initials={p.name[0]} />
}

/* --------------------------------------------------- footer Request menu */

export function RequestButton({ onDocumentReview, onSignature }: { onDocumentReview: () => void; onSignature: () => void }) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState({ left: 0, bottom: 0 })
  const wrapRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const toggle = () => {
    if (!open && wrapRef.current) {
      const r = wrapRef.current.getBoundingClientRect()
      setPos({ left: r.left, bottom: window.innerHeight - r.top + 4 })
    }
    setOpen(o => !o)
  }

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!wrapRef.current?.contains(t) && !menuRef.current?.contains(t)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  const run = (fn: () => void) => { setOpen(false); fn() }

  return (
    <div ref={wrapRef} className={styles.requestWrap}>
      <Button
        variant="primary"
        size="m"
        iconRight={<Icon svg={open ? angleUpSvg : angleDownSvg} />}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      >
        Request
      </Button>
      {open && createPortal(
        <div ref={menuRef} className={styles.menu} style={pos} role="menu">
          <button type="button" role="menuitem" className={styles.menuItem} onClick={() => run(onDocumentReview)}>
            <span className={styles.menuIcon} aria-hidden="true"><Icon svg={reviewSvg} /></span>
            Document review
          </button>
          <button type="button" role="menuitem" className={styles.menuItem} onClick={() => run(onSignature)}>
            <span className={styles.menuIcon} aria-hidden="true"><Icon svg={signatureSvg} /></span>
            Signature
          </button>
        </div>,
        document.body,
      )}
    </div>
  )
}

/* ------------------------------------------------- status line (footer) */

export function ReviewLine({ review, onManage }: { review: Review; onManage: () => void }) {
  const badge = STATUS_BADGE[review.status]
  const n = review.reviewers.length
  return (
    <div className={styles.reviewLine}>
      <span>Document review</span>
      <BadgeStatus type={badge.type} label={badge.label} />
      {n > 0 && (
        <span className={styles.access}>
          <AvatarsGroup
            size="s"
            max={3}
            items={review.reviewers.map(r => {
              const p = approverById(r.id)
              return p.src ? { src: p.src } : { initials: p.name[0] }
            })}
          />
          Access provided to {n} user{n === 1 ? '' : 's'}
        </span>
      )}
      <Button variant="link" size="m" onClick={onManage}>Manage</Button>
    </div>
  )
}

/* ------------------------------------------------------------- drawer */

export interface ReviewDrawerProps {
  open:        boolean
  /** true while the review exists only in the drawer (not saved / sent yet). */
  isNew:       boolean
  review:      Review
  meetingName: string
  onChange:    (next: Review) => void
  onSaveDraft: () => void
  onSend:      () => void
  onComplete:  () => void
  onReopen:    () => void
  onNotify:    () => void
  onDelete:    () => void
  onClose:     () => void
}

export function ReviewDrawer({
  open, isNew, review, meetingName,
  onChange, onSaveDraft, onSend, onComplete, onReopen, onNotify, onDelete, onClose,
}: ReviewDrawerProps) {
  const [renaming, setRenaming] = useState(false)
  const [nameDraft, setNameDraft] = useState(review.attachment)
  useEffect(() => { if (!open) setRenaming(false) }, [open])

  const set = (patch: Partial<Review>) => onChange({ ...review, ...patch })
  const { status, reviewers } = review
  const sent = !isNew && status !== 'draft'
  const done = reviewers.filter(r => r.completedAt).length
  const badge = STATUS_BADGE[status]

  const addReviewer = (id: string) => {
    if (!id || reviewers.some(r => r.id === id)) return
    set({ reviewers: [...reviewers, { id }] })
  }
  const removeReviewer = (id: string) => set({ reviewers: reviewers.filter(r => r.id !== id) })
  const completeFor = (id: string) => {
    const next = reviewers.map(r => (r.id === id ? { ...r, completedAt: new Date() } : r))
    const allDone = next.every(r => r.completedAt)
    onChange({ ...review, reviewers: next, status: allDone ? 'completed' : review.status })
  }

  const commitRename = () => {
    const v = nameDraft.trim()
    if (v) set({ attachment: v })
    setRenaming(false)
  }

  const options = PEOPLE_OPTIONS.filter(o => !reviewers.some(r => r.id === o.value))

  const footer = (
    <StickyFooter
      variant="drawer"
      left={
        status === 'completed' ? (
          <Button variant="secondary" intent="neutral" size="m" onClick={onReopen}>Reopen</Button>
        ) : status === 'in-progress' ? (
          <>
            <Button variant="primary" size="m" onClick={onComplete}>Complete</Button>
            <Button variant="secondary" intent="neutral" size="m" onClick={onNotify}>Notify assignee</Button>
          </>
        ) : (
          <>
            <Button variant="primary" size="m" disabled={reviewers.length === 0} onClick={onSend}>Send review</Button>
            {isNew && <Button variant="secondary" intent="neutral" size="m" onClick={onSaveDraft}>Save as draft</Button>}
          </>
        )
      }
      right={
        isNew ? undefined : (
          <Tooltip label="Delete review" position="top">
            <Button
              variant="secondary"
              intent="danger"
              size="m"
              iconOnly={<Icon svg={trashSvg} />}
              aria-label="Delete review"
              onClick={onDelete}
            />
          </Tooltip>
        )
      }
    />
  )

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`Review minutes “${meetingName}”`}
      titleReadOnly
      headerType="Document review"
      headerTypeIcon={reviewSvg}
      headerBadge={isNew ? undefined : <BadgeStatus type={badge.type} label={badge.label} />}
      footer={footer}
      ariaLabel="Document review"
      bodyClassName={styles.body}
    >
      <div className={styles.form}>
       <div className={styles.fields}>
        {/* Reviewers */}
        <section className={styles.field}>
          <div className={styles.labelRow}>
            <span className={styles.label}>Reviewers</span>
            {sent && <span className={styles.counter}>Completed {done}/{reviewers.length}</span>}
          </div>
          {status !== 'completed' && (
            <Autocomplete
              key={reviewers.length}
              variant="no-border"
              clearable
              options={options}
              value=""
              placeholder="Choose user"
              aria-label="Add reviewer"
              onChange={v => addReviewer(v as string)}
            />
          )}
          {reviewers.length > 0 && (
            <ul className={styles.people}>
              {reviewers.map(r => {
                const p = approverById(r.id)
                return (
                  <li key={r.id} className={styles.person}>
                    <PersonAvatar id={r.id} />
                    <span className={styles.personName}>{p.name}</span>
                    <span className={styles.personActions}>
                      {!r.completedAt && status !== 'completed' && (
                        <Tooltip label="Remove" position="top">
                          <button type="button" className={styles.rowBtn} aria-label={`Remove ${p.name}`} onClick={() => removeReviewer(r.id)}>
                            <Icon svg={closeSvg} />
                          </button>
                        </Tooltip>
                      )}
                      {!r.completedAt && status === 'in-progress' && (
                        <Tooltip label={`Complete for ${p.name}`} position="top">
                          <button type="button" className={styles.rowBtn} aria-label={`Complete for ${p.name}`} onClick={() => completeFor(r.id)}>
                            <Icon svg={checkSvg} />
                          </button>
                        </Tooltip>
                      )}
                    </span>
                    {r.completedAt && (
                      <Tooltip label={fmtDate(r.completedAt)} position="top">
                        <span className={styles.done} tabIndex={0} aria-label={`Completed on ${fmtDate(r.completedAt)}`}>
                          <Icon svg={doneSvg} />
                        </span>
                      </Tooltip>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className={styles.field}>
          <span className={styles.label}>Due date</span>
          <DatePicker
            className={styles.fullWidth}
            variant="no-border"
            value={review.dueDate}
            onChange={d => set({ dueDate: d })}
            clearable
            placeholder="MM/DD/YYYY"
          />
        </section>

        <section className={styles.field}>
          <span className={styles.label}>Linked to</span>
          <Autocomplete
            variant="no-border"
            clearable
            options={MEETING_OPTIONS}
            value={review.linkedTo}
            placeholder="Choose meeting"
            aria-label="Linked meeting"
            onChange={v => set({ linkedTo: v as string })}
          />
        </section>

        <section className={styles.field}>
          <span className={styles.label}>Description</span>
          <TextArea
            className={styles.descTA}
            rows={1}
            value={review.description}
            placeholder="Add any details"
            aria-label="Description"
            onChange={e => set({ description: e.target.value })}
          />
        </section>

       </div>

        <section className={styles.attachments}>
          <span className={styles.label}>Attachments</span>
          <div className={styles.attachment}>
            <span className={styles.fileIcon} aria-hidden="true"><Icon svg={linkSvg} /></span>
            {renaming ? (
              <input
                className={styles.renameInput}
                value={nameDraft}
                autoFocus
                aria-label="Attachment name"
                onChange={e => setNameDraft(e.target.value)}
                onBlur={commitRename}
                onKeyDown={e => {
                  if (e.key === 'Enter') commitRename()
                  if (e.key === 'Escape') { e.stopPropagation(); setRenaming(false) }
                }}
              />
            ) : (
              <span className={styles.fileName}>{review.attachment}</span>
            )}
            {!renaming && (
              <Tooltip label="Rename" position="top">
                <button
                  type="button"
                  className={`${styles.rowBtn} ${styles.rowBtnS}`}
                  aria-label="Rename attachment"
                  onClick={() => { setNameDraft(review.attachment); setRenaming(true) }}
                >
                  <Icon svg={editSvg} />
                </button>
              </Tooltip>
            )}
          </div>
        </section>
      </div>
    </Drawer>
  )
}
