export type RichTextNode = {
  [key: string]: unknown
  children?: RichTextNode[]
  format?: number | string
  text?: string
  type: string
}

export type RichTextValue = {
  root: { children: RichTextNode[] } & RichTextNode
}

export type EditableValue = RichTextValue | string

function isNode(value: unknown): value is RichTextNode {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }
  const node = value as RichTextNode
  return (
    typeof node.type === 'string' &&
    node.type.length > 0 &&
    (node.type !== 'text' || (typeof node.text === 'string' && node.children === undefined)) &&
    (node.children === undefined || (Array.isArray(node.children) && node.children.every(isNode)))
  )
}

export function isRichTextValue(value: unknown): value is RichTextValue {
  if (!value || typeof value !== 'object' || !('root' in value)) {
    return false
  }
  const { root } = value
  return isNode(root) && root.type === 'root' && Array.isArray(root.children)
}

export function isSafeLinkURL(url: string): boolean {
  if (!url.trim()) {
    return false
  }
  try {
    const { protocol } = new URL(url, 'https://example.com')
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(protocol)
  } catch {
    return false
  }
}

// Annotation labels are plain text. The patch always carries the original tree.
export function annotationLabel(value: EditableValue): string {
  if (typeof value === 'string') {
    return value
  }
  return value.root.children.map(textOf).join('\n').trim() || 'Rich text'
}

export function textOf(node: RichTextNode): string {
  if (node.type === 'text') {
    return node.text ?? ''
  }
  if (node.type === 'linebreak') {
    return '\n'
  }
  return node.children?.map(textOf).join(node.type === 'list' ? '\n' : '') ?? ''
}
