'use client'

import {
  Bold,
  Box,
  Code,
  Highlighter,
  Italic,
  Link2,
  LockKeyhole,
  Maximize2,
  Minimize2,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Subscript,
  Superscript,
  Underline,
  Undo2,
} from 'lucide-react'
import { type ReactNode, useId, useLayoutEffect, useRef, useState } from 'react'

import {
  isSafeLinkURL,
  type RichTextNode,
  type RichTextValue,
  textOf,
} from '../../utils/rich-text.js'
import { editableChildren, textContainers } from '../../utils/rich-text-nodes.js'
import { EditorActions } from '../editor-actions.js'
import { IconTrashAlt } from '../icons/icons.js'
import toolbar from '../toolbar/styles.module.scss'
import { findNode, formatText, replaceNode } from './editor-state.js'
import { useLiveRichText } from './preview.js'
import styles from './styles.module.scss'

const formats = [
  { bit: 1, Icon: Bold, label: 'Bold', shortcut: 'b', style: 'bold' },
  { bit: 2, Icon: Italic, label: 'Italic', shortcut: 'i', style: 'italic' },
  { bit: 8, Icon: Underline, label: 'Underline', shortcut: 'u', style: 'underline' },
  { bit: 4, Icon: Strikethrough, label: 'Strikethrough', style: 'strikethrough' },
  { bit: 128, Icon: Highlighter, label: 'Highlight', style: 'highlight' },
  { bit: 16, Icon: Code, label: 'Inline code', style: 'code' },
  { bit: 32, Icon: Subscript, label: 'Subscript', style: 'subscript' },
  { bit: 64, Icon: Superscript, label: 'Superscript', style: 'superscript' },
]

const protectedLabels = new Map([
  ['block', 'Block'],
  ['horizontalrule', 'Divider'],
  ['inlineBlock', 'Inline block'],
  ['relationship', 'Relationship'],
  ['upload', 'Media'],
])

type Props = {
  error?: string
  fieldPath?: string
  initialValue: RichTextValue
  isExiting?: boolean
  lightMode?: boolean
  onCancel: () => void
  onDelete?: () => void
  onSubmit: (value: RichTextValue) => void
  style: React.CSSProperties
}

// Let the browser manage the caret and IME while typing. Only write to the
// DOM when undo, redo, or formatting has actually changed this run.
function TextRun({
  className,
  label,
  onChange,
  onFocus,
  path,
  text,
}: {
  className: string
  label: string
  onChange: (text: string) => void
  onFocus: () => void
  path: string
  text: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (el && el.textContent !== text) {
      el.textContent = text
    }
  }, [text])
  return (
    <span
      aria-label={label}
      className={className}
      contentEditable="plaintext-only"
      data-run={path}
      onFocus={onFocus}
      onInput={(event) => onChange(event.currentTarget.textContent ?? '')}
      ref={ref}
      role="textbox"
      tabIndex={0}
    />
  )
}

export function RichTextEditor({
  error,
  fieldPath,
  initialValue,
  isExiting,
  lightMode,
  onCancel,
  onDelete,
  onSubmit,
  style,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [expanded, setExpanded] = useState(false)
  const [activePath, setActivePath] = useState<number[]>([])
  const [value, setValue] = useState(initialValue)
  const past = useRef<RichTextValue[]>([])
  const future = useRef<RichTextValue[]>([])
  const lastInput = useRef({ key: '', time: 0 })
  const restore = useRef<{ path: string; select: boolean } | null>(null)
  const activeNode = findNode(value.root, activePath)
  const activeFormat = typeof activeNode?.format === 'number' ? activeNode.format : 0
  const editing = activeNode?.type === 'text'
  const urls: ReactNode[] = []
  let valid = true
  let segmentCount = 0

  useLayoutEffect(() => {
    const el = dialog.current!
    if (expanded) {
      el.showModal()
    } else {
      el.show()
    }
    el.querySelector<HTMLElement>('[data-run]')?.focus({ preventScroll: true })
    return () => el.close()
  }, [expanded])

  useLayoutEffect(() => {
    const target = restore.current
    if (!target) {
      return
    }
    restore.current = null
    const el =
      dialog.current?.querySelector<HTMLElement>(`[data-run="${target.path}"]`) ??
      dialog.current?.querySelector<HTMLElement>('[data-run]')
    if (!el) {
      return
    }
    el.focus()
    const selection = window.getSelection()
    selection?.selectAllChildren(el.firstChild ?? el)
    if (!target.select) {
      selection?.collapseToEnd()
    }
  }, [value])

  function change(next: RichTextValue, key = '') {
    const now = Date.now()
    if (!key || lastInput.current.key !== key || now - lastInput.current.time > 700) {
      past.current = [...past.current.slice(-99), value]
    }
    lastInput.current = { key, time: now }
    future.current = []
    setValue(next)
  }

  function history(redo: boolean) {
    const next = (redo ? future : past).current.pop()
    if (!next) {
      return
    }
    const destination = redo ? past : future
    destination.current.push(value)
    lastInput.current.key = ''
    if (editing) {
      restore.current = { path: activePath.join('-'), select: false }
    }
    setValue(next)
  }

  function format(bit: number) {
    if (!editing) {
      return
    }
    const selection = window.getSelection()
    const el = dialog.current?.querySelector(`[data-run="${activePath.join('-')}"]`)
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null
    const selected = range && !range.collapsed && el?.contains(range.commonAncestorContainer)
    // A browser can anchor "select all" on the element, whose offsets
    // count DOM children instead of characters.
    const start = selected && range.startContainer !== el ? range.startOffset : 0
    const end = selected ? start + range.toString().length : 0
    const { path, value: next } = formatText(value, activePath, bit, start, end)
    restore.current = { path: path.join('-'), select: Boolean(selected) }
    setActivePath(path)
    change(next)
  }

  function renderChildren(node: RichTextNode, path: number[]): ReactNode {
    return editableChildren(node).map((child, index) => renderNode(child, [...path, index]))
  }

  function renderNode(node: RichTextNode, path: number[]): ReactNode {
    const key = path.join('-')
    if (node.type === 'text' && typeof node.text === 'string') {
      segmentCount++
      const mask = typeof node.format === 'number' ? node.format : 0
      return (
        <TextRun
          className={[
            styles.run,
            ...formats.filter((f) => mask & f.bit).map((f) => styles[f.style]),
          ].join(' ')}
          key={key}
          label={`Text segment ${segmentCount}`}
          onChange={(text) => change(replaceNode(value, path, { ...node, text }), key)}
          onFocus={() => setActivePath(path)}
          path={key}
          text={node.text}
        />
      )
    }
    if (node.type === 'link' || node.type === 'autolink') {
      const fields = node.fields as Record<string, unknown> | undefined
      if (fields?.linkType === 'custom' && typeof fields.url === 'string') {
        const original = findNode(initialValue.root, path)?.fields as
          | Record<string, unknown>
          | undefined
        const invalid = fields.url !== original?.url && !isSafeLinkURL(fields.url)
        if (invalid) {
          valid = false
        }
        const errorID = `${id}-error-${key}`
        urls.push(
          <div key={key}>
            <label className={styles.url}>
              <Link2 size={15} />
              <span>{textOf(node) || 'Link'}</span>
              <input
                aria-describedby={invalid ? errorID : undefined}
                aria-invalid={invalid}
                aria-label="Link URL"
                autoComplete="off"
                inputMode="url"
                onChange={(event) =>
                  change(
                    replaceNode(value, path, {
                      ...node,
                      fields: { ...fields, url: event.target.value },
                    }),
                    key,
                  )
                }
                onFocus={() => setActivePath([])}
                spellCheck={false}
                value={fields.url}
              />
            </label>
            {invalid && (
              <div className={styles.error} id={errorID} role="alert">
                Use a web address, relative path, email or telephone link.
              </div>
            )}
          </div>,
        )
      }
      return (
        <span className={styles.link} key={key}>
          {renderChildren(node, path)}
        </span>
      )
    }
    if (node.type === 'linebreak') {
      return <br key={key} />
    }
    if (node.type === 'tab') {
      return <span key={key}>{'\t'}</span>
    }
    if (node.type === 'list' || textContainers.has(node.type)) {
      return (
        <div className={styles[node.type]} data-list={node.listType} data-tag={node.tag} key={key}>
          {renderChildren(node, path)}
        </div>
      )
    }
    const label = protectedLabels.get(node.type) ?? 'Custom content'
    return (
      <span className={styles.protectedNode} key={key}>
        <Box size={16} />
        {label} preserved
        <LockKeyhole size={13} />
      </span>
    )
  }

  const body = renderChildren(value.root, [])
  useLiveRichText(fieldPath, value, valid)
  const words = value.root.children.reduce(
    (count, node) => count + (textOf(node).match(/\S+/g)?.length ?? 0),
    0,
  )
  const Expand = expanded ? Minimize2 : Maximize2
  const expandLabel = expanded ? 'Restore size' : 'Expand editor'
  return (
    // The dialog handles shortcuts bubbling from its editing controls.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <dialog
      aria-describedby={error ? id : undefined}
      aria-label="Edit rich text"
      className={[
        styles.dialog,
        lightMode ? styles.light : '',
        expanded ? styles.expanded : '',
      ].join(' ')}
      data-annotation-popup
      data-exiting={isExiting || undefined}
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
      onKeyDown={(event) => {
        event.stopPropagation()
        if (!expanded && event.key === 'Escape' && !event.nativeEvent.isComposing) {
          event.preventDefault()
          onCancel()
          return
        }
        if (event.nativeEvent.isComposing || !(event.metaKey || event.ctrlKey)) {
          return
        }
        const key = event.key.toLowerCase()
        const shortcut = formats.find((f) => f.shortcut === key)
        if (key === 'enter') {
          event.preventDefault()
          if (valid && !isExiting) {
            onSubmit(value)
          }
        } else if (key === 'z') {
          event.preventDefault()
          history(event.shiftKey)
        } else if (shortcut && editing) {
          event.preventDefault()
          format(shortcut.bit)
        }
      }}
      ref={dialog}
      style={expanded ? undefined : style}
    >
      <section aria-label="Rich text" className={styles.editor}>
        <div aria-label="Formatting" className={styles.formats} role="group">
          {formats.map(({ bit, Icon, label, shortcut }) => (
            <button
              aria-label={label}
              aria-pressed={Boolean(activeFormat & bit)}
              className={toolbar.controlButton}
              data-content-edit={Boolean(activeFormat & bit) || undefined}
              disabled={!editing}
              key={bit}
              onClick={() => format(bit)}
              onMouseDown={(e) => e.preventDefault()}
              title={shortcut ? `${label} (⌘/Ctrl+${shortcut.toUpperCase()})` : label}
              type="button"
            >
              <Icon size={16} />
            </button>
          ))}
          <span className={toolbar.divider} />
          <button
            aria-label="Clear formatting"
            className={toolbar.controlButton}
            disabled={!editing || !activeFormat}
            onClick={() => format(activeFormat)}
            onMouseDown={(e) => e.preventDefault()}
            title="Clear formatting"
            type="button"
          >
            <RemoveFormatting size={16} />
          </button>
          <div className={styles.history}>
            <button
              aria-label="Undo"
              className={toolbar.controlButton}
              disabled={!past.current.length}
              onClick={() => history(false)}
              title="Undo"
              type="button"
            >
              <Undo2 size={16} />
            </button>
            <button
              aria-label="Redo"
              className={toolbar.controlButton}
              disabled={!future.current.length}
              onClick={() => history(true)}
              title="Redo"
              type="button"
            >
              <Redo2 size={16} />
            </button>
          </div>
          <span className={toolbar.divider} />
          <button
            aria-label={expandLabel}
            className={toolbar.controlButton}
            onClick={() => setExpanded(!expanded)}
            title={expandLabel}
            type="button"
          >
            <Expand size={15} />
          </button>
        </div>
        <div className={styles.scroll}>
          <div className={styles.document}>{body}</div>
          {urls.length > 0 && <div className={styles.links}>{urls}</div>}
        </div>
      </section>
      {error && (
        <div className={styles.error} id={id} role="alert">
          {error}
        </div>
      )}
      <footer className={styles.footer}>
        {onDelete && (
          <button
            aria-label="Delete edit"
            className={toolbar.controlButton}
            data-danger
            onClick={onDelete}
            title="Delete edit"
            type="button"
          >
            <IconTrashAlt size={21} />
          </button>
        )}
        <span className={styles.count}>
          {words} {words === 1 ? 'word' : 'words'}
        </span>
        <EditorActions
          disabled={!valid || isExiting}
          label="Apply changes"
          onCancel={onCancel}
          onSubmit={() => onSubmit(value)}
          title="Apply changes (⌘/Ctrl+Enter)"
        />
      </footer>
    </dialog>
  )
}
