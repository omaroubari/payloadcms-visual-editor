export const richTextNode = (text: string, format = 0) => ({
  type: 'text',
  version: 1,
  detail: 0,
  format,
  mode: 'normal',
  style: '',
  text,
})

export function blockRichText(
  heading: string | null,
  description: string | null,
  tag: 'h2' | 'h3' = 'h2',
) {
  const element = { direction: null, format: '' as const, indent: 0, version: 1 }
  const children = []
  if (heading) {
    children.push({ ...element, type: 'heading', tag, children: [richTextNode(heading)] })
  }
  if (description) {
    for (const line of description.split(/\r?\n/)) {
      children.push({
        ...element,
        type: 'paragraph',
        textFormat: 0,
        textStyle: '',
        children: line ? [richTextNode(line)] : [],
      })
    }
  }
  return { root: { ...element, type: 'root', children } }
}
