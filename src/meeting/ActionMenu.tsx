/* ActionMenu — a small popover action menu anchored under a trigger button.
   Generalises the ItemMenu pattern (portal, outside-click / Escape close,
   reposition on scroll/resize) so it can drive both an icon-only "…" kebab
   (e.g. an attachment row) and a labelled secondary button (e.g. "Add
   document"). Figma 11998-197472 (attachment contextual menu). */

import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '../components/Button/Button'
import { Tooltip } from '../components/Tooltip/Tooltip'
import { functional } from '../icons/functional'
import styles from './ActionMenu.module.css'

const ellipsisSvg = functional.find(i => i.name === 'ellipsis-h')!.svg

export interface ActionMenuItem {
  key:     string
  label:   string
  icon:    string            // raw SVG string from an icon set
  danger?: boolean
  onSelect: () => void
}

export interface ActionMenuProps {
  items: ActionMenuItem[]
  /** Which edge of the trigger the menu's matching edge anchors under. */
  align?: 'left' | 'right'
  /** Opens below the trigger (default) or above it — for triggers near the
      bottom of the viewport, e.g. a floating bottom toolbar. */
  placement?: 'bottom' | 'top'
  /** 'kebab' = icon-only "…" trigger; 'button' = labelled secondary button. */
  trigger?: 'kebab' | 'button'
  triggerLabel?: string
  /** Button trigger style. Default 'secondary'. */
  triggerVariant?: 'primary' | 'secondary'
  /** Leading icon for a 'button' trigger. */
  triggerIcon?: string
  /** Trigger button size (S=32px kebab for compact rows). */
  size?: 's' | 'm' | 'l'
  ariaLabel?: string
  /** 'button' trigger rendered as a square icon-only button (needs triggerIcon; triggerLabel names it). */
  iconOnlyTrigger?: boolean
  /** Hover tooltip on the trigger (shown above it). */
  tooltip?: string
  disabled?: boolean
  className?: string
}

export function ActionMenu({
  items,
  align = 'right',
  placement = 'bottom',
  trigger = 'kebab',
  triggerLabel,
  triggerVariant = 'secondary',
  triggerIcon,
  size = 'm',
  ariaLabel,
  tooltip,
  iconOnlyTrigger,
  disabled,
  className,
}: ActionMenuProps) {
  const [open, setOpen] = useState(false)
  const [pos,  setPos]  = useState({ top: 0, bottom: 0, left: 0, right: 0 })

  const triggerRef = useRef<HTMLDivElement>(null)
  const menuRef    = useRef<HTMLDivElement>(null)

  const calcPos = useCallback(() => {
    if (!triggerRef.current) return
    const r = triggerRef.current.getBoundingClientRect()
    setPos({ top: r.bottom + 4, bottom: window.innerHeight - r.top + 4, left: r.left, right: window.innerWidth - r.right })
  }, [])

  const openMenu  = useCallback(() => { calcPos(); setOpen(true) }, [calcPos])
  const closeMenu = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      const t = e.target as Node
      if (triggerRef.current?.contains(t) || menuRef.current?.contains(t)) return
      closeMenu()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open, closeMenu])

  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') closeMenu() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open, closeMenu])

  useEffect(() => {
    if (!open) return
    window.addEventListener('scroll', calcPos, true)
    window.addEventListener('resize', calcPos)
    return () => {
      window.removeEventListener('scroll', calcPos, true)
      window.removeEventListener('resize', calcPos)
    }
  }, [open, calcPos])

  const run = (fn: () => void) => { closeMenu(); fn() }

  const kebabButton = (
    <Button
      variant="tertiary"
      intent="neutral"
      size={size}
      disabled={disabled}
      iconOnly={<span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: ellipsisSvg }} />}
      onClick={() => (open ? closeMenu() : openMenu())}
      aria-label={ariaLabel ?? 'More options'}
      aria-haspopup="menu"
      aria-expanded={open}
    />
  )

  const labelButton = (
    <Button
      variant={triggerVariant}
      {...(triggerVariant === 'secondary' ? { intent: 'neutral' as const } : {})}
      size={size}
      disabled={disabled}
      {...(iconOnlyTrigger
        ? {
            iconOnly: <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: triggerIcon ?? '' }} />,
            'aria-label': ariaLabel ?? triggerLabel,
          }
        : {
            iconLeft: triggerIcon ? <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: triggerIcon }} /> : undefined,
          })}
      onClick={() => (open ? closeMenu() : openMenu())}
      aria-haspopup="menu"
      aria-expanded={open}
    >
      {iconOnlyTrigger ? undefined : triggerLabel}
    </Button>
  )

  const vertical = placement === 'top' ? { bottom: pos.bottom } : { top: pos.top }
  const anchor = align === 'right' ? { ...vertical, right: pos.right } : { ...vertical, left: pos.left }

  return (
    <div ref={triggerRef} className={[styles.wrap, className].filter(Boolean).join(' ')}>
      {trigger === 'kebab' ? (
        tooltip ? <Tooltip label={tooltip} position="top">{kebabButton}</Tooltip> : kebabButton
      ) : (
        tooltip ? <Tooltip label={tooltip} position="top">{labelButton}</Tooltip> : labelButton
      )}

      {open && createPortal(
        <div ref={menuRef} className={styles.menu} style={anchor} role="menu">
          {items.map(it => (
            <button
              key={it.key}
              type="button"
              className={[styles.item, it.danger ? styles.itemDanger : ''].filter(Boolean).join(' ')}
              role="menuitem"
              onClick={() => run(it.onSelect)}
            >
              <span className={styles.icon} aria-hidden="true" dangerouslySetInnerHTML={{ __html: it.icon }} />
              {it.label}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  )
}

export default ActionMenu
