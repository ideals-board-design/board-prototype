/* HubHeader — shared top navigation bar
   Logo always links to / (home = board hub).
   Design system link → /design-system.html */

import logoSvg from './logo-sidebar.svg?raw'
import styles from './HubHeader.module.css'
import { Tabs } from '../components/Tabs/Tabs'
import { useTheme } from '../hooks/useTheme'

export interface HubHeaderProps {
  /** Mark which link is the current page (no href, visually active) */
  activePage?: 'design-system'
  /** Show the Research / Prototype tabs right after the logo */
  activeTab?: HubTab
  onTabChange?: (tab: HubTab) => void
}

export type HubTab = 'research' | 'prototype'

const HUB_TABS = [
  { id: 'research', label: 'Research' },
  { id: 'prototype', label: 'Prototype' },
]

export function HubHeader({ activePage, activeTab, onTabChange }: HubHeaderProps) {
  const { resolvedTheme, toggleTheme } = useTheme()

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        <a href="/" className={styles.logoLink} aria-label="Board home">
          <span
            className={styles.logo}
            dangerouslySetInnerHTML={{ __html: logoSvg }}
            aria-hidden
          />
        </a>
        {activeTab && (
          <Tabs
            className={styles.tabs}
            tabs={HUB_TABS}
            value={activeTab}
            onChange={id => onTabChange?.(id as HubTab)}
          />
        )}
      </div>

      <nav className={styles.nav} aria-label="Utilities">
        <button
          type="button"
          className={styles.themeToggle}
          onClick={toggleTheme}
          aria-pressed={resolvedTheme === 'dark'}
        >
          {resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}
        </button>
        {activePage === 'design-system'
          ? <span className={[styles.navLink, styles.navLinkActive].join(' ')}>Design system</span>
          : <a href="/design-system.html" className={styles.navLink}>Design system</a>
        }
      </nav>
    </header>
  )
}

export default HubHeader
