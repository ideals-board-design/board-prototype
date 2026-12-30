/* HubPage — Ideals Board overview landing
   Figma node 35372-4538

   Three views:
   - 'list'      → the prototypes registry (default)
   - 'dashboard' → Dashboard flows (opened from the Dashboard row)
   - 'public'    → Public page flows (opened from the Public page row)
   - 'ai-assistant' → AI assistant flows (opened from the AI assistant row) */

import { useState } from 'react'
import { HubHeader } from './HubHeader'
import { Button } from '../components/Button/Button'
import { arrows } from '../icons/arrows'
import ResearchPage from '../research/ResearchPage'
import styles from './HubPage.module.css'

const angleLeftSvg = arrows.find(i => i.name === 'angle-left-b')!.svg
const angleRightSvg = arrows.find(i => i.name === 'angle-right-fill')!.svg

/* ── Features registry ─────────────────────────────────────
   Add a new entry here whenever a new feature page is built.
   `href` opens a prototype directly; `view` opens an in-hub sub-page. */
type SubView = 'dashboard' | 'public' | 'meeting' | 'ai-assistant' | 'recycle-bin'
type View = 'list' | SubView | 'ai-research'

const FEATURES: { id: string; name: string; designer: string; href?: string; view?: SubView }[] = [
  {
    id: 'chats',
    name: 'Chats',
    designer: 'Jaroslav Getman',
    href: '/chats.html',
  },
  {
    id: 'tasks',
    name: 'Tasks',
    designer: 'Jaroslav Getman',
    href: '/tasks.html',
  },
  {
    id: 'dashboard',
    name: 'Dashboard',
    designer: 'Jaroslav Getman',
    view: 'dashboard',
  },
  {
    id: 'form',
    name: 'Form with hover color fill',
    designer: 'Jaroslav Getman',
    href: '/form.html',
  },
  {
    id: 'documents',
    name: 'Documents',
    designer: 'Jaroslav Getman',
    href: '/documents.html',
  },
  {
    id: 'meeting',
    name: 'Meeting',
    designer: 'Elena Skurtova',
    view: 'meeting',
  },
  {
    id: 'meet-to-vtt',
    name: 'Convert a Google Meet transcript to VTT',
    designer: 'Elena Skurtova',
    href: '/vtt.html',
  },
  {
    id: 'recycle-bin',
    name: 'Recycle bin',
    designer: 'Elena Skurtova',
    view: 'recycle-bin',
  },
  {
    id: 'public-page',
    name: 'Public page',
    designer: 'Elena Skurtova',
    view: 'public',
  },
  {
    id: 'ai-assistant',
    name: 'AI assistant',
    designer: 'Elena Skurtova',
    view: 'ai-assistant',
  },
]

/* ── Dashboard flows ───────────────────────────────────────
   Grouped by persona. Each flow links to its prototype. */
const DASHBOARD_FLOWS: { title: string; flows: { id: string; name: string; href: string }[] }[] = [
  {
    title: 'Corporate secretary flows',
    flows: [
      { id: 'cs-empty',  name: 'Empty state',    href: '/dashboard.html' },
      { id: 'cs-before', name: 'Before meeting', href: '/cs-before-meeting.html' },
      { id: 'cs-during', name: 'During meeting', href: '/blank.html?title=During+meeting+%E2%80%94+Corporate+secretary' },
      { id: 'cs-after',  name: 'After meeting',  href: '/blank.html?title=After+meeting+%E2%80%94+Corporate+secretary' },
    ],
  },
  {
    title: 'Board member flows',
    flows: [
      { id: 'bm-empty',  name: 'Empty state',    href: '/dashboard.html' },
      { id: 'bm-before', name: 'Before meeting', href: '/blank.html?title=Before+meeting+%E2%80%94+Board+member' },
      { id: 'bm-during', name: 'During meeting', href: '/blank.html?title=During+meeting+%E2%80%94+Board+member' },
    ],
  },
]

/* ── Public page flows ─────────────────────────────────────
   Grouped under "Create". Each flow links to its prototype. */
const PUBLIC_PAGE_FLOWS: { title: string; flows: { id: string; name: string; href: string }[] }[] = [
  {
    title: 'Create',
    flows: [
      { id: 'public-web',     name: 'Web',                      href: '/blank.html?title=Web+%E2%80%94+Public+page' },
      { id: 'public-meeting', name: 'Meeting creation public',  href: '/meeting-creation-public.html' },
      { id: 'public-agenda',  name: 'Agenda public',            href: '/blank.html?title=Agenda+public' },
      { id: 'public-minutes', name: 'Minutes public',           href: '/blank.html?title=Minutes+public' },
    ],
  },
]

/* ── Meeting flows ─────────────────────────────────────────
   Role-selection: Secretary keeps the existing Meeting prototype; Board member
   is a placeholder until its own flow is built. */
const MEETING_FLOWS: { title: string; flows: { id: string; name: string; href: string }[] }[] = [
  {
    title: 'Select a role',
    flows: [
      { id: 'meeting-board-member', name: 'Board member', href: '/board-member.html' },
      { id: 'meeting-secretary',    name: 'Secretary',    href: '/meeting.html' },
    ],
  },
  {
    title: 'Test versions',
    flows: [
      { id: 'test-action-log', name: 'Action log', href: '/action-log.html' },
      { id: 'test-template-minutes', name: 'Minutes (document review, template)', href: '/template-minutes.html' },
    ],
  },
]

/* ── AI assistant flows ────────────────────────────────────
   Placeholder until the AI Hub prototypes are built. */
const AI_ASSISTANT_FLOWS: { title: string; flows: { id: string; name: string; href: string }[] }[] = [
  {
    title: 'AI agent',
    flows: [
      { id: 'ai-fab-tasks', name: 'Floating AI agent button · Tasks', href: '/ai-assistant.html' },
    ],
  },
]

/* ── Recycle bin options ───────────────────────────────────
   Two alternatives of the same page: with and without bulk selection. */
const RECYCLE_BIN_FLOWS: { title: string; flows: { id: string; name: string; href: string }[] }[] = [
  {
    title: 'Options',
    flows: [
      { id: 'recycle-bin-bulk',   name: 'With bulk actions',    href: '/recycle-bin.html?mode=bulk' },
      { id: 'recycle-bin-simple', name: 'Without bulk actions', href: '/recycle-bin.html?mode=simple' },
    ],
  },
]

const SUB_PAGES: Record<SubView, { title: string; groups: typeof DASHBOARD_FLOWS }> = {
  dashboard: { title: 'Dashboard', groups: DASHBOARD_FLOWS },
  public: { title: 'Public page', groups: PUBLIC_PAGE_FLOWS },
  meeting: { title: 'Meeting', groups: MEETING_FLOWS },
  'ai-assistant': { title: 'AI assistant', groups: AI_ASSISTANT_FLOWS },
  'recycle-bin': { title: 'Recycle bin', groups: RECYCLE_BIN_FLOWS },
}

/* Top-level Prototypes list is always shown alphabetically by name,
   regardless of registration order above. */
const SORTED_FEATURES = [...FEATURES].sort((a, b) => a.name.localeCompare(b.name))

export default function HubPage() {
  const [view, setView] = useState<View>('list')

  return (
    <div className={styles.shell}>
      <HubHeader />

      {view === 'ai-research' ? (
        <>
        <div className={[styles.flowsHeader, styles.researchBar].join(' ')}>
          <Button
            variant="tertiary"
            intent="neutral"
            size="s"
            iconOnly={
              <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: angleLeftSvg }} />
            }
            onClick={() => setView('ai-assistant')}
            aria-label="Back to AI assistant"
          />
          <h1 className={styles.flowsTitle}>AI assistant · Research</h1>
        </div>
        <div className={styles.researchPane}>
          <ResearchPage />
        </div>
        </>
      ) : view === 'list' ? (
        <main className={styles.main}>
          <h1 className={styles.sectionTitle}>Prototypes</h1>
          <div className={styles.list}>
            {SORTED_FEATURES.map(f => (
              f.view ? (
                <button
                  key={f.id}
                  type="button"
                  className={styles.row}
                  onClick={() => setView(f.view!)}
                >
                  <span className={styles.featureName}>{f.name}</span>
                  <span className={styles.designerName}>{f.designer}</span>
                  <span className={styles.rowChevron} dangerouslySetInnerHTML={{ __html: angleRightSvg }} />
                </button>
              ) : (
                <a key={f.id} href={f.href} className={styles.row}>
                  <span className={styles.featureName}>{f.name}</span>
                  <span className={styles.designerName}>{f.designer}</span>
                  <span className={styles.rowChevron} dangerouslySetInnerHTML={{ __html: angleRightSvg }} />
                </a>
              )
            ))}
          </div>
        </main>
      ) : (
        <main className={styles.main}>
          <div className={styles.flowsHeader}>
            <Button
              variant="tertiary"
              intent="neutral"
              size="s"
              iconOnly={
                <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: angleLeftSvg }} />
              }
              onClick={() => setView('list')}
              aria-label="Back to prototypes"
            />
            <h1 className={styles.flowsTitle}>{SUB_PAGES[view].title}</h1>
          </div>

          {SUB_PAGES[view].groups.map(group => (
            <section key={group.title} className={styles.flowGroup}>
              <h2 className={styles.groupTitle}>{group.title}</h2>
              <div className={styles.list}>
                {group.flows.map(flow => (
                  <a key={flow.id} href={flow.href} className={styles.row}>
                    <span className={styles.featureName}>{flow.name}</span>
                    <span className={styles.rowChevron} dangerouslySetInnerHTML={{ __html: angleRightSvg }} />
                  </a>
                ))}
              </div>
            </section>
          ))}

          {view === 'ai-assistant' && (
            <section className={styles.flowGroup}>
              <h2 className={styles.groupTitle}>Research</h2>
              <div className={styles.list}>
                <button type="button" className={styles.row} onClick={() => setView('ai-research')}>
                  <span className={styles.featureName}>Research</span>
                  <span className={styles.rowChevron} dangerouslySetInnerHTML={{ __html: angleRightSvg }} />
                </button>
              </div>
            </section>
          )}
        </main>
      )}
    </div>
  )
}
