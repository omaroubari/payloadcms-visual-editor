import { isSafeLinkURL, type RichTextNode, type RichTextValue } from './rich-text.js'
import { editableChildren, textContainers } from './rich-text-nodes.js'

// Formatting a selection can split one text node into several. Each extra
// run must inherit the same stored metadata, never fields from the client.
function matchTextRuns(children: RichTextNode[], edits: RichTextNode[]) {
  if (children.length === edits.length) {
    return children
  }
  const metadata = ({ format: _format, text: _text, ...rest }: RichTextNode) => JSON.stringify(rest)
  const sources: RichTextNode[] = []
  for (const child of children) {
    if (child.type !== 'text') {
      sources.push(child)
      continue
    }
    const template = metadata(child)
    const previous = sources.at(-1)
    if (previous?.type === 'text' && metadata(previous) === template) {
      continue
    }
    const start = sources.length
    while (edits[sources.length]?.type === 'text' && metadata(edits[sources.length]) === template) {
      sources.push(child)
    }
    if (sources.length === start) {
      throw new Error('Rich text metadata changed')
    }
  }
  return sources
}

// Preview relationships may be populated. Keep the server's depth-zero data
// and copy only changes the editor supports onto it.
export function mergeRichText(current: RichTextValue, next: RichTextValue): RichTextValue {
  function merge(node: RichTextNode, edit: RichTextNode): RichTextNode {
    if (node.type !== edit.type) {
      throw new Error('Rich text structure changed')
    }
    if (node.type === 'text') {
      const result = { ...node, text: edit.text }
      if (edit.format !== node.format) {
        const format = edit.format
        if (typeof format !== 'number' || !Number.isSafeInteger(format) || format < 0) {
          throw new Error('Invalid text format')
        }
        result.format = format
      }
      return result
    }

    const link = node.type === 'link' || node.type === 'autolink'
    if (!link && !textContainers.has(node.type) && !['list', 'root'].includes(node.type)) {
      return node
    }

    const result = { ...node }
    if (link) {
      const fields = node.fields as Record<string, unknown> | undefined
      const edited = edit.fields as Record<string, unknown> | undefined
      if (
        fields?.linkType === 'custom' &&
        typeof fields.url === 'string' &&
        edited?.url !== fields.url
      ) {
        if (typeof edited?.url !== 'string' || !isSafeLinkURL(edited.url)) {
          throw new Error('Invalid link URL')
        }
        result.fields = { ...fields, url: edited.url }
      }
    }

    if (!node.children?.length && !edit.children?.length) {
      return result
    }
    const edits = edit.children
    if (!edits) {
      throw new Error('Rich text structure changed')
    }
    const children = matchTextRuns(editableChildren(node), edits)
    if (children.length !== edits.length) {
      throw new Error('Rich text structure changed')
    }
    result.children = children.map((child, i) => merge(child, edits[i]))
    return result
  }

  return { ...current, root: merge(current.root, next.root) as RichTextValue['root'] }
}
