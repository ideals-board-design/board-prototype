/* AiAgentPanel — "Ask AI" popover that opens above the floating AI agent button.
   Matches the Figma "Ask AI" popover (Meetings file, Section 4): header with
   "Side panel" + close, context dropdown, scrollable body (greeting + suggested
   questions → conversation with sources, feedback and coverage note) and a
   text-area footer. Esc or × closes it. */

import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button/Button'
import { actions } from '../icons/actions'
import { arrows } from '../icons/arrows'
import { condition } from '../icons/condition'
import { functional } from '../icons/functional'
import { communication } from '../icons/communication'
import { custom } from '../icons/custom'
import styles from './AiAgentPanel.module.css'

const ALL_ICONS = [...actions, ...arrows, ...condition, ...functional, ...communication, ...custom]
const icon = (name: string) => ALL_ICONS.find(i => i.name === name)?.svg ?? ''
const Svg = ({ name }: { name: string }) => (
  <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: icon(name) }} />
)

interface Answer {
  intro: string
  bullets?: string[]
  sources: { label: string; link?: boolean }[]
  note?: string
}

type Message =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'ai'; answer: Answer }

/* Contexts the assistant can be scoped to. The first is the page the user is on. */
const CONTEXTS = [
  { id: 'page', label: 'This page · Tasks' },
  { id: 'meetings', label: 'Meetings' },
  { id: 'documents', label: 'Documents' },
  { id: 'directory', label: 'Directory' },
]

const OVERDUE: Answer = {
  intro: '3 tasks assigned to you are overdue:',
  bullets: [
    'Approve Q3 budget — due Nov 28',
    'Send signed NDA to counsel — due Dec 2',
    'Review audit committee charter — due Dec 5',
  ],
  sources: [{ label: 'Tasks · 3 items' }, { label: 'Board Meeting, Nov 14', link: true }],
  note: 'Covers 1 of 2 meetings — you do not have access to the Mar 12 closed session.',
}

const LISBON: Answer = {
  intro: 'Operating expenses fell from $4.2M (Q1) to $3.6M (Q4). Main drivers: lower travel and one-off legal costs in Q2.',
  sources: [
    { label: 'Board of Directors / March 2026', link: true },
    { label: 'Board of Directors / April 2026', link: true },
  ],
  note: 'Covers 2 of 3 meetings — you do not have access to the Board of Directors / July 2026 closed session.',
}

const FALLBACK: Answer = {
  intro: 'This is a prototype: answers to new questions are not generated yet.',
  sources: [],
}

/* Reads the page behind the panel (everything except the panel itself and the nav)
   and answers from it with simple keyword matching — a stand-in for a real model. */
const STOP = new Set(['what', 'which', 'when', 'where', 'who', 'whom', 'this', 'that', 'there', 'about', 'with', 'from', 'have', 'show', 'tell', 'page', 'does', 'are', 'the', 'and', 'for', 'any', 'me', 'my'])

function readPage() {
  const root = document.getElementById('root')
  if (!root) return null
  const inScope = (el: Element) => !el.closest('[role="dialog"], nav, aside, [data-agentation-root]')
  const clean = (el: Element) => (el as HTMLElement).innerText.replace(/\s+/g, ' ').trim()
  const headings = Array.from(root.querySelectorAll('h1, h2, h3')).filter(inScope).map(clean).filter(Boolean)
  const rows = Array.from(root.querySelectorAll('tr, [role="row"], li')).filter(inScope).map(clean).filter(t => t.length > 8)
  return { headings, rows: Array.from(new Set(rows)) }
}

function answerFromPage(question: string): Answer {
  const page = readPage()
  if (!page || (page.rows.length === 0 && page.headings.length === 0)) {
    return { intro: 'I could not read any content on this page.', sources: [] }
  }
  const src = [{ label: 'This page · Tasks' }]
  const q = question.toLowerCase()
  if (/summar|overview|what.?s on|about this page/.test(q)) {
    return {
      intro: `This page has ${page.rows.length} items.`,
      bullets: [...page.headings.slice(0, 2), ...page.rows.slice(0, 3)].slice(0, 5),
      sources: src,
    }
  }
  const tokens = q.split(/[^a-z0-9а-яіїєґ]+/).filter(t => t.length > 2 && !STOP.has(t))
  const scored = page.rows
    .map(r => ({ r, n: tokens.filter(t => r.toLowerCase().includes(t)).length }))
    .filter(x => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5)
  if (scored.length === 0) {
    return { intro: 'I could not find anything about that on this page. Try switching the context or rephrasing.', sources: src }
  }
  return {
    intro: `Found ${scored.length} matching ${scored.length === 1 ? 'item' : 'items'} on this page:`,
    bullets: scored.map(x => x.r),
    sources: src,
  }
}

const SUGGESTIONS: { text: string; answer: Answer }[] = [
  { text: 'Which tasks are overdue?', answer: OVERDUE },
  { text: 'What did the board decide about the Lisbon office?', answer: LISBON },
]

export interface AiAgentPanelProps {
  open: boolean
  onClose: () => void
}

export function AiAgentPanel({ open, onClose }: AiAgentPanelProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [context, setContext] = useState(CONTEXTS[0])
  const [menuOpen, setMenuOpen] = useState(false)
  const [rated, setRated] = useState<Record<number, 'up' | 'down' | null>>({})
  const bodyRef = useRef<HTMLDivElement>(null)
  const nextId = useRef(1)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (menuOpen) setMenuOpen(false)
      else onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose, menuOpen])

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  function send(text: string, answer?: Answer) {
    const value = text.trim()
    if (!value) return
    const userId = nextId.current++
    const aiId = nextId.current++
    setMessages(m => [...m, { id: userId, role: 'user', text: value }])
    setDraft('')
    window.setTimeout(() => {
      const result = answer ?? (context.id === 'page' ? answerFromPage(value) : FALLBACK)
      setMessages(m => [...m, { id: aiId, role: 'ai', answer: result }])
    }, 600)
  }

  const empty = messages.length === 0

  return (
    <section
      className={[styles.panel, open ? styles.open : ''].filter(Boolean).join(' ')}
      role="dialog"
      aria-label="Ask AI"
      aria-hidden={!open}
    >
      {/* Header */}
      <header className={styles.header}>
        <h2 className={styles.title}>Ask AI</h2>
        <div className={styles.headerActions}>
          <Button variant="tertiary" intent="neutral" size="m">Side panel</Button>
          <Button variant="tertiary" intent="neutral" size="m" aria-label="Close" onClick={onClose} iconOnly={<Svg name="multiply" />} />
        </div>
      </header>

      {/* Context dropdown */}
      <div className={styles.contextWrap}>
        <button
          type="button"
          className={[styles.context, menuOpen ? styles.contextOpen : ''].filter(Boolean).join(' ')}
          aria-haspopup="listbox"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(o => !o)}
        >
          <span className={styles.contextLabel}>Context:</span>
          <span className={styles.contextValue}>{context.label}</span>
          <span className={styles.contextChevron}><Svg name="angle-down-fill" /></span>
        </button>
        {menuOpen && (
          <ul className={styles.menu} role="listbox" aria-label="Context">
            {CONTEXTS.map(c => (
              <li key={c.id} role="option" aria-selected={c.id === context.id}>
                <button
                  type="button"
                  className={[styles.menuItem, c.id === context.id ? styles.menuItemSelected : ''].filter(Boolean).join(' ')}
                  onClick={() => { setContext(c); setMenuOpen(false) }}
                >
                  {c.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Body */}
      <div className={styles.body} ref={bodyRef}>
        {empty && (
          <>
            <p className={styles.greeting}>Hi Elena. Ask about this page, a meeting or your documents. With “This page” context I read what is on screen.</p>
            <div className={styles.suggested}>
              <p className={styles.suggestedTitle}>Suggested questions</p>
              {SUGGESTIONS.map(s => (
                <button key={s.text} type="button" className={styles.suggestion} onClick={() => send(s.text, s.answer)}>
                  <span className={styles.suggestionText}>{s.text}</span>
                  <span className={styles.icon16}><Svg name="arrow-up-right" /></span>
                </button>
              ))}
            </div>
          </>
        )}

        {messages.map(m => {
          if (m.role === 'user') {
            return (
              <div key={m.id} className={styles.userRow}>
                <div className={styles.userBubble}>{m.text}</div>
              </div>
            )
          }
          const { answer } = m
          const rating = rated[m.id] ?? null
          return (
            <div key={m.id} className={styles.aiMsg}>
              <div className={styles.answer}>
                <p className={styles.answerText}>{answer.intro}</p>
                {answer.bullets && (
                  <ul className={styles.answerList}>
                    {answer.bullets.map(b => <li key={b}>{b}</li>)}
                  </ul>
                )}
              </div>

              {answer.sources.length > 0 && (
                <div className={styles.sources}>
                  <span className={styles.sourcesTitle}>Sources</span>
                  <div className={styles.sourceChips}>
                    {answer.sources.map(s => (
                      <span key={s.label} className={styles.chip}>
                        {s.label}
                        {s.link && <span className={styles.icon16}><Svg name="arrow-up-right" /></span>}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {answer.note && (
                <div className={styles.banner}>
                  <span className={styles.bannerIcon}><Svg name="info-circle" /></span>
                  <p className={styles.bannerText}>{answer.note}</p>
                </div>
              )}

              <div className={styles.actions}>
                <Button variant="tertiary" intent="neutral" size="s" aria-label="Copy answer" iconOnly={<Svg name="copy" />} />
                <Button
                  variant="tertiary" intent="neutral" size="s" aria-label="Good answer" aria-pressed={rating === 'up'}
                  onClick={() => setRated(r => ({ ...r, [m.id]: rating === 'up' ? null : 'up' }))}
                  iconOnly={<Svg name="thumbs-up" />}
                />
                <Button
                  variant="tertiary" intent="neutral" size="s" aria-label="Bad answer" aria-pressed={rating === 'down'}
                  onClick={() => setRated(r => ({ ...r, [m.id]: rating === 'down' ? null : 'down' }))}
                  iconOnly={<Svg name="thumbs-down" />}
                />
              </div>
            </div>
          )
        })}
      </div>

      {/* Footer */}
      <footer className={styles.footer}>
        <form className={styles.input} onSubmit={e => { e.preventDefault(); send(draft) }}>
          <textarea
            className={styles.field}
            rows={2}
            placeholder="Ask a question…"
            aria-label="Ask a question"
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(draft) }
            }}
          />
          <div className={styles.inputTools}>
            <Button
              variant="tertiary"
              intent="neutral"
              size="s"
              type="submit"
              aria-label="Send"
              disabled={!draft.trim()}
              iconOnly={<Svg name="send" />}
            />
          </div>
        </form>
        <p className={styles.hint}>AI can make mistakes. Check important information.</p>
      </footer>
    </section>
  )
}

export default AiAgentPanel
