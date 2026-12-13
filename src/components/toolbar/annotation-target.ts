import type { Annotation } from '../../types.js'
import type { ReactComponentMode } from './toolbar-settings.js'

import { identifyElement } from '../../utils/element-identification.js'
import { getReactComponentName } from '../../utils/react-detection.js'
import {
  findNearestComponentSource,
  formatSourceLocation,
  getSourceLocation,
} from '../../utils/source-location.js'

/**
 * Composes element identification with React component detection.
 * This is the boundary where we combine framework-agnostic element ID
 * with React-specific component name detection.
 */
export function identifyElementWithReact(
  element: HTMLElement,
  reactMode: ReactComponentMode = 'filtered',
): {
  /** Raw element name without React path */
  elementName: string
  /** Combined name for display (React path + element) */
  name: string
  /** DOM path */
  path: string
  /** React component path (e.g., '<SideNav> <LinkComponent>') */
  reactComponents: null | string
} {
  const { name: elementName, path } = identifyElement(element)

  // If React detection is off, just return element info
  if (reactMode === 'off') {
    return { name: elementName, elementName, path, reactComponents: null }
  }

  const reactInfo = getReactComponentName(element, { mode: reactMode })

  return {
    name: reactInfo.path ? `${reactInfo.path} ${elementName}` : elementName,
    elementName,
    path,
    reactComponents: reactInfo.path,
  }
}

/**
 * Recursively pierces shadow DOMs to find the deepest element at a point.
 * document.elementFromPoint() stops at shadow hosts, so we need to
 * recursively check inside open shadow roots to find the actual target.
 */
export function deepElementFromPoint(x: number, y: number): HTMLElement | null {
  let element = document.elementFromPoint(x, y) as HTMLElement | null
  if (!element) {
    return null
  }

  // Keep drilling down through shadow roots
  while (element?.shadowRoot) {
    const deeper = element.shadowRoot.elementFromPoint(x, y) as HTMLElement | null
    if (!deeper || deeper === element) {
      break
    }
    element = deeper
  }

  return element
}

export function findAnnotationTarget({ boundingBox, isFixed }: Annotation): HTMLElement | null {
  if (!boundingBox) {
    return null
  }

  const { height, width, x, y } = boundingBox
  const element = deepElementFromPoint(
    x + width / 2,
    y + height / 2 - (isFixed ? 0 : window.scrollY),
  )
  if (!element) {
    return null
  }

  // A much smaller element is probably a child of the original target.
  const rect = element.getBoundingClientRect()
  return rect.width / width < 0.5 || rect.height / height < 0.5 ? null : element
}

export function isElementFixed(element: HTMLElement): boolean {
  let current: HTMLElement | null = element
  while (current && current !== document.body) {
    const style = window.getComputedStyle(current)
    const position = style.position
    if (position === 'fixed' || position === 'sticky') {
      return true
    }
    current = current.parentElement
  }
  return false
}

export function detectSourceFile(element: Element): string | undefined {
  const result = getSourceLocation(element as HTMLElement)
  const loc = result.found ? result : findNearestComponentSource(element as HTMLElement)
  if (loc.found && loc.source) {
    return formatSourceLocation(loc.source, 'path')
  }
  return undefined
}

export function isSameAnnotationElement(
  left: Pick<Annotation, 'elementPath' | 'fullPath' | 'payloadCMS'>,
  right: Pick<Annotation, 'elementPath' | 'fullPath' | 'payloadCMS'>,
) {
  if (left.payloadCMS && typeof left.payloadCMS.value !== 'string') {
    return left.payloadCMS.path === right.payloadCMS?.path
  }
  if (left.fullPath && right.fullPath) {
    return left.fullPath === right.fullPath
  }

  return left.elementPath === right.elementPath && left.payloadCMS?.path === right.payloadCMS?.path
}
