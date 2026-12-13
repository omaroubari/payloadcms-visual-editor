import type { RichTextNode, RichTextValue } from '../../utils/rich-text.js'

import { editableChildren } from '../../utils/rich-text-nodes.js'

export function replaceNode(
  value: RichTextValue,
  path: number[],
  replacement: RichTextNode,
): RichTextValue {
  function replace(node: RichTextNode, depth: number): RichTextNode {
    if (depth === path.length) {
      return replacement
    }
    const children = editableChildren(node).map((child, index) =>
      index === path[depth] ? replace(child, depth + 1) : child,
    )
    return { ...node, children }
  }

  return { ...value, root: replace(value.root, 0) as RichTextValue['root'] }
}

export function findNode(root: RichTextNode, path: number[]): RichTextNode | undefined {
  return path.reduce<RichTextNode | undefined>(
    (node, index) => node && editableChildren(node)[index],
    root,
  )
}

// Only the selected text receives the new format. Keep the surrounding runs
// inside their original paragraph, list item or link, including custom metadata.
export function formatText(value: RichTextValue, path: number[], bit: number, start = 0, end = 0) {
  const node = findNode(value.root, path)
  if (!node || node.type !== 'text' || typeof node.text !== 'string') {
    return { path, value }
  }
  const current = typeof node.format === 'number' ? node.format : 0
  // Lexical subscript and superscript are mutually exclusive.
  const other = bit === 32 ? 64 : bit === 64 ? 32 : 0
  const formatted = { ...node, format: (current ^ bit) & ~other }
  if (start === end || (start === 0 && end === node.text.length)) {
    return { path, value: replaceNode(value, path, formatted) }
  }

  const parentPath = path.slice(0, -1)
  const parent = findNode(value.root, parentPath)!
  const children = [...editableChildren(parent)]
  const index = path[path.length - 1]
  children.splice(
    index,
    1,
    ...(start ? [{ ...node, text: node.text.slice(0, start) }] : []),
    { ...formatted, text: node.text.slice(start, end) },
    ...(end < node.text.length ? [{ ...node, text: node.text.slice(end) }] : []),
  )
  return {
    path: [...parentPath, index + (start ? 1 : 0)],
    value: replaceNode(value, parentPath, { ...parent, children }),
  }
}
