/* AiAgentFab — floating action button for the AI agent.
   Fixed to the bottom-right corner of the viewport, above page content. */

import styles from './AiAgentFab.module.css'

export interface AiAgentFabProps {
  /** Whether the agent panel is open (button shows its pressed state) */
  open?: boolean
  onClick?: () => void
}

export function AiAgentFab({ open = false, onClick }: AiAgentFabProps) {
  return (
    <button
      type="button"
      className={[styles.fab, open ? styles.open : ''].filter(Boolean).join(' ')}
      aria-label="AI agent"
      aria-pressed={open}
      onClick={onClick}
    >
      <span className={styles.label} aria-hidden>AI</span>
    </button>
  )
}

export default AiAgentFab
