export const richTextNode = (text: string, format = 0) => ({
  type: 'text',
  detail: 0,
  format,
  mode: 'normal',
  style: '',
  text,
  version: 1,
})

export function blockRichText(
  heading: null | string,
  description: null | string,
  tag: 'h2' | 'h3' = 'h2',
) {
  const element = { direction: null, format: '' as const, indent: 0, version: 1 }
  const children = []
  if (heading) {
    children.push({ ...element, type: 'heading', children: [richTextNode(heading)], tag })
  }
  if (description) {
    for (const line of description.split(/\r?\n/)) {
      children.push({
        ...element,
        type: 'paragraph',
        children: line ? [richTextNode(line)] : [],
        textFormat: 0,
        textStyle: '',
      })
    }
  }
  return { root: { ...element, type: 'root', children } }
}
