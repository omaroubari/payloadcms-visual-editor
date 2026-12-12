import type { CSSProperties } from 'react'

import toolbarStyles from '../styles.module.scss'
import styles from './styles.module.scss'

// Matching SVG commands let each stroke interpolate between the two icons.
const glyphPaths = [
  { closed: 'M11.5 12L5.5 12', open: 'M17.25 6.75L6.75 17.25' },
  { closed: 'M18.5 6.75L5.5 6.75', open: 'M17.25 17.25L6.75 6.75' },
  { closed: 'M9.25 17.25L5.5 17.25', open: 'M12 12L12 12' },
  {
    closed:
      'M16 12.75C16.6 14.6 17.4 15.4 19.25 16C17.4 16.6 16.6 17.4 16 19.25C15.4 17.4 14.6 16.6 12.75 16C14.6 15.4 15.4 14.6 16 12.75Z',
    open: 'M12 12C12 12 12 12 12 12C12 12 12 12 12 12C12 12 12 12 12 12C12 12 12 12 12 12Z',
  },
]

export function ToolbarLauncherIcon({ isOpen }: { isOpen: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className={styles.glyph}
      data-open={isOpen}
      fill="none"
      height={24}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      viewBox="0 0 24 24"
      width={24}
    >
      {glyphPaths.map(({ closed, open }) => (
        <path
          d={isOpen ? open : closed}
          key={closed}
          style={
            {
              '--closed-path': `path("${closed}")`,
              '--open-path': `path("${open}")`,
            } as CSSProperties
          }
        />
      ))}
    </svg>
  )
}

export function ToolbarCloseButton({
  alignTooltipRight,
  onClose,
}: {
  alignTooltipRight: boolean
  onClose: () => void
}) {
  return (
    <div
      className={`${toolbarStyles.buttonWrapper} ${alignTooltipRight ? toolbarStyles.buttonWrapperAlignRight : ''}`}
    >
      <button
        aria-label="Exit"
        className={toolbarStyles.controlButton}
        onClick={(event) => {
          event.stopPropagation()
          onClose()
        }}
        type="button"
      />
      <span className={toolbarStyles.buttonTooltip}>
        Exit
        <span className={toolbarStyles.shortcut}>Esc</span>
      </span>
    </div>
  )
}
