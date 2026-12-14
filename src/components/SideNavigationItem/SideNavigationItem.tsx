/* SideNavigationItem — Figma nodes 34954-1796 (Default), 34954-1797 (Selected), 34954-1798 (Hover)
   Width: 240px, inner pad 12px, gap 16px, icon 24×24, text Inter Medium 15px/20px */

import { navigation } from '../../icons/navigation'
import { actions } from '../../icons/actions'
import { Tooltip } from '../Tooltip/Tooltip'
import styles from './SideNavigationItem.module.css'

export type NavMenuItemKey =
  | 'chats'
  | 'dashboard'
  | 'directory'
  | 'documents'
  | 'help'
  | 'meetings'
  | 'recycle-bin'
  | 'reports'
  | 'search'
  | 'settings'
  | 'tasks'

export interface SideNavigationItemProps {
  menuItem:  NavMenuItemKey
  label:     string
  selected?: boolean
  onClick?:  () => void
  /** Icon-only rail mode (laptop tier, 1024–1439px) — hides the label, wraps
   *  the row in a tooltip showing it instead. */
  rail?:     boolean
  /** Mobile/tablet drawer tiers (390–1023px) — Figma's tighter drawer
   *  padding. Full sidebar and the rail keep the original padding. */
  drawer?:   boolean
}

/* Items with no dedicated nav icon pair yet fall back to a DS action icon
   (same glyph for default and hover/selected; colour comes from CSS). */
const NAV_ICON_FALLBACK: Record<string, string> = {
  'recycle-bin': actions.find(i => i.name === 'trash-alt')?.svg ?? '',
}

function getIcon(name: string) {
  const found = navigation.find(i => i.name === name)?.svg
  if (found) return found
  return NAV_ICON_FALLBACK[name.replace(/-(default|hover-selected)$/, '')] ?? ''
}

export function SideNavigationItem({ menuItem, label, selected, onClick, rail, drawer }: SideNavigationItemProps) {
  const item = (
    <div
      className={[styles.item, rail ? styles.rail : '', drawer ? styles.drawer : '', selected ? styles.selected : ''].filter(Boolean).join(' ')}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') onClick?.() }}
      aria-current={selected ? 'page' : undefined}
      aria-label={rail ? label : undefined}
    >
      <div className={styles.inner}>
        <span
          className={[styles.icon, styles.iconDefault].join(' ')}
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: getIcon(`${menuItem}-default`) }}
        />
        <span
          className={[styles.icon, styles.iconActive].join(' ')}
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: getIcon(`${menuItem}-hover-selected`) }}
        />
        {!rail && <span className={styles.label}>{label}</span>}
      </div>
    </div>
  )

  return rail
    ? <Tooltip label={label} position="right" wrapperClassName={styles.railTooltipWrapper}>{item}</Tooltip>
    : item
}

export default SideNavigationItem
