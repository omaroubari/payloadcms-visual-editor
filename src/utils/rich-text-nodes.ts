import type { RichTextNode } from './rich-text.js'

export const textContainers = new Set(['heading', 'listitem', 'paragraph', 'quote'])

export function createTextNode(text: string): RichTextNode {
  return {
    type: 'text',
    detail: 0,
    format: 0,
    mode: 'normal',
    style: '',
    text,
    version: 1,
  }
}

export function createParagraphNode(children: RichTextNode[]): RichTextNode {
  return {
    type: 'paragraph',
    children,
    direction: null,
    format: '',
    indent: 0,
    textFormat: 0,
    textStyle: '',
    version: 1,
  }
}

export function editableChildren(node: RichTextNode): RichTextNode[] {
  if (node.children?.length) {
    return node.children
  }

  // These nodes are only created in the saved value when their text is edited.
  if (node.type === 'root') {
    return [createParagraphNode([createTextNode('')])]
  }
  return textContainers.has(node.type) ? [createTextNode('')] : []
}
