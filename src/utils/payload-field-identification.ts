import { closestCrossingShadow, identifyElement } from './element-identification.js'

export interface PayloadFieldInfo {
  name: string
  path: string
}

export function identifyPayloadField(element: HTMLElement): PayloadFieldInfo | undefined {
  const marker = closestCrossingShadow(element, '[data-payload-path]')
  if (!marker || !(marker instanceof HTMLElement)) {
    return undefined
  }
  const path = marker.dataset.payloadPath
  const { name } = identifyElement(element)
  return {
    name: path ? `${element.tagName.toLowerCase()} ${path}` : name,
    path: path ?? 'Path not found',
  }
}