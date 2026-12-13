'use client'

import { useCallback, useEffect, useId, useImperativeHandle, useRef, useState } from 'react'

import type { EditableValue } from '../../utils/rich-text.js'

import { originalSetTimeout } from '../../utils/freeze-animations.js'
import { EditorActions } from '../editor-actions.js'
import { IconTrash } from '../icons/icons.js'
import { RichTextEditor } from '../rich-text-editor/index.js'
import styles from './styles.module.scss'

// =============================================================================
// Helpers
// =============================================================================

/** Focus an element while temporarily blocking focus-trap libraries (e.g. Radix
 *  FocusScope) from reclaiming focus via focusin/focusout handlers. */
function focusBypassingTraps(el: HTMLElement | null) {
  if (!el) {
    return
  }
  const trap = (e: Event) => e.stopImmediatePropagation()
  document.addEventListener('focusin', trap, true)
  document.addEventListener('focusout', trap, true)
  try {
    el.focus()
  } finally {
    document.removeEventListener('focusin', trap, true)
    document.removeEventListener('focusout', trap, true)
  }
}

// =============================================================================
// Types
// =============================================================================

export interface AnnotationPopupCSSProps {
  /** Accent for design feedback. CMS fields use the content edit theme. */
  accentColor?: string
  anchor: { x: number; y: number }
  /** Computed styles for the selected element */
  computedStyles?: Record<string, string>
  /** Element name to display in header */
  element: string
  error?: string
  fieldPath?: string
  /** Initial value for textarea (for edit mode) */
  initialValue?: EditableValue
  /** External exit state (parent controls exit animation) */
  isExiting?: boolean
  /** Light mode styling */
  lightMode?: boolean
  /** Called when popup is cancelled/dismissed */
  onCancel: () => void
  /** Called when delete button is clicked (only shown if provided) */
  onDelete?: () => void
  /** Called when annotation is submitted with text */
  onSubmit: (value: EditableValue) => void
  /** Placeholder text for the textarea */
  placeholder?: string
  /** Optional selected/highlighted text */
  selectedText?: string
  /** Label for submit button (default: "Add") */
  submitLabel?: string
  /** Optional timestamp display (e.g., "@ 1.23s" for animation feedback) */
  timestamp?: string
}

export interface AnnotationPopupCSSHandle {
  /** Shake the popup (e.g., when user clicks outside) */
  shake: () => void
}

// =============================================================================
// Component
// =============================================================================

type PopupProps = {
  ref?: React.RefObject<AnnotationPopupCSSHandle | null>
} & AnnotationPopupCSSProps

export function AnnotationPopupCSS({ initialValue = '', ...props }: PopupProps) {
  const [viewport, setViewport] = useState(() => ({
    height: window.innerHeight,
    width: window.innerWidth,
  }))
  useEffect(() => {
    const resize = () => setViewport({ height: window.innerHeight, width: window.innerWidth })
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])

  // Marker x is a percentage, while y is already in viewport pixels.
  const { x, y } = props.anchor
  const width = Math.min(typeof initialValue === 'string' ? 280 : 500, viewport.width - 40)
  const edge = 20 + width / 2
  const left = Math.max(edge, Math.min(viewport.width - edge, (x / 100) * viewport.width))
  const above = y > viewport.height - 290 && y > viewport.height / 2
  const offset = Math.max(20, (above ? viewport.height - y : y) + 20)
  const style = {
    left,
    maxHeight: viewport.height - offset - 20,
    width,
    ...(above ? { bottom: offset } : { top: offset }),
  }

  if (typeof initialValue !== 'string') {
    return (
      <RichTextEditor
        error={props.error}
        fieldPath={props.fieldPath}
        initialValue={initialValue}
        isExiting={props.isExiting}
        lightMode={props.lightMode}
        onCancel={props.onCancel}
        onDelete={props.onDelete}
        onSubmit={props.onSubmit}
        style={style}
      />
    )
  }
  return <TextPopup {...props} initialValue={initialValue} style={style} />
}

function TextPopup({
  accentColor = '#3c82f7',
  computedStyles,
  element,
  error,
  fieldPath,
  initialValue = '',
  isExiting = false,
  lightMode = false,
  onCancel,
  onDelete,
  onSubmit,
  placeholder = 'What should change?',
  ref,
  selectedText,
  style,
  submitLabel = 'Add',
  timestamp,
}: { initialValue: string; style: React.CSSProperties } & PopupProps) {
  const errorId = useId()
  const [value, setValue] = useState(initialValue)
  const canSubmit = Boolean(value.trim())
  const [isShaking, setIsShaking] = useState(false)
  const [animState, setAnimState] = useState<'enter' | 'entered' | 'exit' | 'initial'>('initial')
  const [isStylesExpanded, setIsStylesExpanded] = useState(false) // Computed styles accordion state
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const cancelTimerRef = useRef<null | number>(null)
  const shakeTimerRef = useRef<null | number>(null)

  // Sync with parent exit state
  useEffect(() => {
    if (isExiting && animState !== 'exit') {
      setAnimState('exit')
    }
  }, [isExiting, animState])

  // Animate in on mount and focus textarea
  useEffect(() => {
    // Start enter animation (use originalSetTimeout to bypass freeze patch)
    originalSetTimeout(() => {
      setAnimState('enter')
    }, 0)
    // Transition to entered state after animation completes
    const enterTimer = originalSetTimeout(() => {
      setAnimState('entered')
    }, 200) // Match animation duration
    const focusTimer = originalSetTimeout(() => {
      // Don't move a caret or selection the user has already placed.
      if (popupRef.current?.contains(document.activeElement)) {
        return
      }
      const textarea = textareaRef.current
      if (textarea) {
        focusBypassingTraps(textarea)
        textarea.selectionStart = textarea.selectionEnd = textarea.value.length
        textarea.scrollTop = textarea.scrollHeight
      }
    }, 50)
    return () => {
      clearTimeout(enterTimer)
      clearTimeout(focusTimer)
      if (cancelTimerRef.current) {
        clearTimeout(cancelTimerRef.current)
      }
      if (shakeTimerRef.current) {
        clearTimeout(shakeTimerRef.current)
      }
    }
  }, [])

  // Shake animation
  const shake = useCallback(() => {
    if (shakeTimerRef.current) {
      clearTimeout(shakeTimerRef.current)
    }
    setIsShaking(true)
    shakeTimerRef.current = originalSetTimeout(() => {
      setIsShaking(false)
      focusBypassingTraps(textareaRef.current)
    }, 250)
  }, [])

  // Expose shake to parent via ref
  useImperativeHandle(
    ref,
    () => ({
      shake,
    }),
    [shake],
  )

  // Handle cancel with exit animation
  const handleCancel = useCallback(() => {
    setAnimState('exit')
    cancelTimerRef.current = originalSetTimeout(() => {
      onCancel()
    }, 150) // Match exit animation duration
  }, [onCancel])

  // Handle submit
  const handleSubmit = useCallback(() => {
    if (!canSubmit) {
      return
    }
    onSubmit(value.trim())
  }, [value, canSubmit, onSubmit])

  // Handle keyboard
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      e.stopPropagation()
      if (e.nativeEvent.isComposing) {
        return
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSubmit()
      }
      if (e.key === 'Escape') {
        handleCancel()
      }
    },
    [handleSubmit, handleCancel],
  )

  const popupClassName = [
    styles.popup,
    lightMode ? styles.light : '',
    animState === 'enter' ? styles.enter : '',
    animState === 'entered' ? styles.entered : '',
    animState === 'exit' ? styles.exit : '',
    isShaking ? styles.shake : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div
      aria-label={element}
      className={popupClassName}
      data-annotation-popup
      data-content-edit={fieldPath ? true : undefined}
      ref={popupRef}
      role="dialog"
      style={{ ...style, '--annotation-accent': accentColor } as React.CSSProperties}
    >
      <div className={styles.header}>
        {computedStyles && Object.keys(computedStyles).length > 0 ? (
          <button
            className={styles.headerToggle}
            onClick={() => {
              const wasExpanded = isStylesExpanded
              setIsStylesExpanded(!isStylesExpanded)
              if (wasExpanded) {
                // Refocus textarea when closing
                originalSetTimeout(() => focusBypassingTraps(textareaRef.current), 0)
              }
            }}
            type="button"
          >
            <svg
              className={`${styles.chevron} ${isStylesExpanded ? styles.expanded : ''}`}
              fill="none"
              height="14"
              viewBox="0 0 14 14"
              width="14"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M5.5 10.25L9 7.25L5.75 4"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.5"
              />
            </svg>
            <span className={styles.element}>{element}</span>
          </button>
        ) : (
          <span className={styles.element}>{element}</span>
        )}
        {timestamp && <span className={styles.timestamp}>{timestamp}</span>}
      </div>

      {/* Collapsible computed styles section - uses grid-template-rows for smooth animation */}
      {computedStyles && Object.keys(computedStyles).length > 0 && (
        <div className={`${styles.stylesWrapper} ${isStylesExpanded ? styles.expanded : ''}`}>
          <div className={styles.stylesInner}>
            <div className={styles.stylesBlock}>
              {Object.entries(computedStyles).map(([key, value]) => (
                <div className={styles.styleLine} key={key}>
                  <span className={styles.styleProperty}>
                    {key.replace(/([A-Z])/g, '-$1').toLowerCase()}
                  </span>
                  : <span className={styles.styleValue}>{value}</span>;
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {selectedText && (
        <div className={styles.quote}>
          &ldquo;{selectedText.slice(0, 80)}
          {selectedText.length > 80 ? '...' : ''}&rdquo;
        </div>
      )}

      <textarea
        aria-describedby={error ? errorId : undefined}
        aria-label={placeholder}
        className={styles.textarea}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        ref={textareaRef}
        rows={2}
        value={value}
      />

      {error && (
        <div className={styles.error} id={errorId} role="alert">
          {error}
        </div>
      )}

      <div className={styles.actions}>
        {onDelete && (
          <div className={styles.deleteWrapper}>
            <button
              aria-label="Delete edit"
              className={styles.deleteButton}
              onClick={onDelete}
              type="button"
            >
              <IconTrash size={22} />
            </button>
          </div>
        )}
        {fieldPath ? (
          <EditorActions
            disabled={!canSubmit}
            label={submitLabel}
            onCancel={handleCancel}
            onSubmit={handleSubmit}
          />
        ) : (
          <>
            <button className={styles.cancel} onClick={handleCancel} type="button">
              Cancel
            </button>
            <button
              className={styles.submit}
              disabled={!canSubmit}
              onClick={handleSubmit}
              type="button"
            >
              {submitLabel}
            </button>
          </>
        )}
      </div>
    </div>
  )
}

export default AnnotationPopupCSS
