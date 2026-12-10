/* AiAgentPanel — "Ask AI" popover that opens above the floating AI agent button.
   Built from DS components (Button, Chip, Avatar) + DS icons.
   Layout: header · context · conversation (answer, sources) · suggested
   questions · input · disclaimer. Esc or × closes it. */

import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button/Button'
import { Chip } from '../components/Chip/Chip'
import { Avatar } from '../components/Avatar/Avatar'
import { actions } from '../icons/actions'
import { arrows } from '../icons/arrows'
import { files } from '../icons/files'
import { functional } from '../icons/functional'
import { navigation } from '../icons/navigation'
import { communication } from '../icons/communication'
import { condition } from '../icons/condition'
import { custom } from '../icons/custom'
import styles from './AiAgentPanel.module.css'

const ALL_ICONS = [...actions, ...arrows, ...files, ...functional, ...navigation, ...communication, ...condition, ...custom]
const icon = (name: string) => ALL_ICONS.find(i => i.name === name)?.svg ?? ''
const Svg = ({ name }: { name: string }) => (
  <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: icon(name) }} />
)

type Message =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'ai'; answer: true }
  | { id: number; role: 'ai'; text: string }

const SOURCES = ['Financial Performance Q3', 'Operating Expenses report', 'Q3 Management Review']

const SUGGESTIONS = [
  'What was the total cost savings in Q3?',
  'How do current expenses compare to the previous quarter?',
  'What risks could affect these savings?',
]

const INITIAL: Message[] = [
  {
    id: 1,
    role: 'user',
    text: 'What specific cost management efforts led to the 5% decrease in operating expenses? Are these savings expected to continue in the upcoming quarters?',
  },
  { id: 2, role: 'ai', answer: true },
]

export interface AiAgentPanelProps {
  open: boolean
  onClose: () => void
}

export function AiAgentPanel({ open, onClose }: AiAgentPanelProps) {
  const [messages, setMessages] = useState<Message[]>(INITIAL)
  const [draft, setDraft] = useState('')
  const [rated, setRated] = useState<'up' | 'down' | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const nextId = useRef(10)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  /* Follow the conversation only once new messages arrive; opening starts at the top. */
  useEffect(() => {
    if (messages.length <= INITIAL.length) return
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  function send(text: string) {
    const value = text.trim()
    if (!value) return
    const userId = nextId.current++
    const aiId = nextId.current++
    setMessages(m => [...m, { id: userId, role: 'user', text: value }])
    setDraft('')
    window.setTimeout(() => {
      setMessages(m => [...m, { id: aiId, role: 'ai', text: 'This is a prototype: answers to new questions are not generated yet.' }])
    }, 600)
  }

  return (
    <section
      className={[styles.panel, open ? styles.open : ''].filter(Boolean).join(' ')}
      role="dialog"
      aria-label="Ask AI"
      aria-hidden={!open}
    >
      {/* Header */}
      <header className={styles.header}>
        <span className={styles.headerIcon}><Svg name="sparkles" /></span>
        <h2 className={styles.title}>Ask AI</h2>
        <div className={styles.headerActions}>
          <Button variant="tertiary" intent="neutral" size="m" aria-label="Open in side panel" iconOnly={<Svg name="sidebar-opened" />} />
          <Button variant="tertiary" intent="neutral" size="m" aria-label="Close" onClick={onClose} iconOnly={<Svg name="multiply" />} />
        </div>
      </header>

      {/* Context */}
      <button type="button" className={styles.context}>
        <span className={styles.contextIcon}><Svg name="file-default" /></span>
        <span className={styles.contextText}><b>Context:</b> Agenda / Board of Directors / March 2026</span>
        <span className={styles.contextChevron}><Svg name="angle-down-fill" /></span>
      </button>

      {/* Conversation */}
      <div className={styles.body} ref={bodyRef}>
        {messages.map(m => {
          if (m.role === 'user') {
            return (
              <div key={m.id} className={styles.userRow}>
                <Avatar size="m" initials="ST" />
                <div className={styles.userBubble}>{m.text}</div>
              </div>
            )
          }
          if ('answer' in m) {
            return (
              <div key={m.id} className={styles.aiRow}>
                <span className={styles.aiAvatar}><Svg name="sparkles" /></span>
                <div className={styles.aiBubble}>
                  <div className={styles.feedback}>
                    <Button variant="tertiary" intent="neutral" size="s" aria-label="Copy answer" iconOnly={<Svg name="copy" />} />
                    <Button
                      variant="tertiary" intent="neutral" size="s" aria-label="Good answer" aria-pressed={rated === 'up'}
                      onClick={() => setRated(r => (r === 'up' ? null : 'up'))} iconOnly={<Svg name="thumbs-up" />}
                    />
                    <Button
                      variant="tertiary" intent="neutral" size="s" aria-label="Bad answer" aria-pressed={rated === 'down'}
                      onClick={() => setRated(r => (r === 'down' ? null : 'down'))} iconOnly={<Svg name="thumbs-down" />}
                    />
                  </div>
                  <p className={styles.answerText}>
                    STAR Enterprises achieved a 5% decrease in operating expenses through several cost management initiatives:
                  </p>
                  <ul className={styles.answerList}>
                    <li><b>Vendor Negotiations:</b> Secured lower prices from suppliers.</li>
                    <li><b>Resource Management:</b> Implemented energy-saving and waste reduction practices.</li>
                    <li><b>Technology Integration:</b> Used automation to cut labor costs.</li>
                  </ul>
                  <p className={styles.answerText}>
                    Some of these savings, such as vendor contracts and process optimization, are expected to continue in the upcoming quarters.
                  </p>
                  <div className={styles.sources}>
                    <span className={styles.sourcesTitle}>Sources ({SOURCES.length})</span>
                    <div className={styles.sourceChips}>
                      {SOURCES.map(s => <Chip key={s} label={s} iconLeft={<Svg name="file-default" />} />)}
                    </div>
                  </div>
                </div>
              </div>
            )
          }
          return (
            <div key={m.id} className={styles.aiRow}>
              <span className={styles.aiAvatar}><Svg name="sparkles" /></span>
              <div className={styles.aiBubble}><p className={styles.answerText}>{m.text}</p></div>
            </div>
          )
        })}

        {/* Suggested questions */}
        <div className={styles.suggested}>
          <div className={styles.suggestedHead}>
            <span className={styles.suggestedTitle}><Svg name="sparkles" />Suggested questions</span>
            <Button variant="tertiary" intent="neutral" size="s" iconLeft={<Svg name="rotate" />}>Refresh</Button>
          </div>
          <ul className={styles.suggestedList}>
            {SUGGESTIONS.map(q => (
              <li key={q}>
                <button type="button" className={styles.suggestion} onClick={() => send(q)}>
                  <span className={styles.suggestionIcon}><Svg name="arrow-up-right" /></span>
                  {q}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Input */}
      <footer className={styles.footer}>
        <form className={styles.input} onSubmit={e => { e.preventDefault(); send(draft) }}>
          <Button variant="tertiary" intent="neutral" size="s" type="button" aria-label="Scope and filters" iconOnly={<Svg name="filter" />} />
          <input
            className={styles.field}
            placeholder="Ask or search within this board book..."
            value={draft}
            onChange={e => setDraft(e.target.value)}
          />
          <Button variant="tertiary" size="s" type="submit" aria-label="Send" iconOnly={<Svg name="send" />} />
        </form>
        <p className={styles.disclaimer}>
          <span className={styles.disclaimerIcon}><Svg name="info-circle" /></span>
          Some answers could be inaccurate. <a href="#learn-more" className={styles.link}>Learn more</a>
        </p>
      </footer>
    </section>
  )
}

export default AiAgentPanel
