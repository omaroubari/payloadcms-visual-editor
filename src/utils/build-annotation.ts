import type { Annotation, PendingAnnotation } from '../types.js'

export function buildAnnotation(pendingAnnotation: PendingAnnotation, comment: string): Annotation {
  const now = Date.now()

  return {
    id: now.toString(),
    accessibility: pendingAnnotation.accessibility,
    boundingBox: pendingAnnotation.boundingBox,
    comment,
    computedStyles: pendingAnnotation.computedStyles,
    cssClasses: pendingAnnotation.cssClasses,
    element: pendingAnnotation.element,
    elementBoundingBoxes: pendingAnnotation.elementBoundingBoxes,
    elementPath: pendingAnnotation.elementPath,
    fullPath: pendingAnnotation.fullPath,
    isFixed: pendingAnnotation.isFixed,
    isMultiSelect: pendingAnnotation.isMultiSelect,
    nearbyElements: pendingAnnotation.nearbyElements,
    nearbyText: pendingAnnotation.nearbyText,
    ...(pendingAnnotation.payloadCMS
      ? { payloadCMS: { path: pendingAnnotation.payloadCMS.path, value: comment } }
      : {}),
    reactComponents: pendingAnnotation.reactComponents,
    selectedText: pendingAnnotation.selectedText,
    sourceFile: pendingAnnotation.sourceFile,
    timestamp: now,
    x: pendingAnnotation.x,
    y: pendingAnnotation.y,
  }
}
