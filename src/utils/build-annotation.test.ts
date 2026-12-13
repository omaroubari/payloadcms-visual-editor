/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { PendingAnnotation } from '../types.js'

import { buildAnnotation } from './build-annotation.js'

function createPendingAnnotation(overrides: Partial<PendingAnnotation> = {}): PendingAnnotation {
  return {
    id: 'pending-123',
    accessibility: 'button',
    boundingBox: { height: 50, width: 100, x: 10, y: 20 },
    comment: '',
    computedStyles: 'color: red;',
    cssClasses: 'btn primary',
    element: 'button',
    elementBoundingBoxes: [{ height: 50, width: 100, x: 10, y: 20 }],
    elementPath: '/html/body/button[1]',
    fullPath: 'html > body > button.btn',
    isFixed: false,
    isMultiSelect: false,
    nearbyElements: '<div></div>',
    nearbyText: 'Click me',
    payloadCMS: { path: 'button.text', value: '' },
    reactComponents: '<App> <Button>',
    selectedText: 'Click',
    sourceFile: 'src/Button.tsx:42',
    timestamp: Date.now(),
    x: 50,
    y: 100,
    ...overrides,
  }
}

describe('buildAnnotation', () => {
  beforeEach(() => {
    // Separate calls can straddle a millisecond boundary on a busy runner.
    const clock = vi.spyOn(Date, 'now').mockReturnValue(1735689600000)
    return () => clock.mockRestore()
  })

  it('maps all identity fields from PendingAnnotation', () => {
    const pending = createPendingAnnotation()
    const result = buildAnnotation(pending, 'test comment')

    expect(result.element).toBe('button')
    expect(result.elementPath).toBe('/html/body/button[1]')
    expect(result.fullPath).toBe('html > body > button.btn')
    expect(result.accessibility).toBe('button')
    expect(result.boundingBox).toEqual({ height: 50, width: 100, x: 10, y: 20 })
    expect(result.cssClasses).toBe('btn primary')
    expect(result.computedStyles).toBe('color: red;')
    expect(result.nearbyElements).toBe('<div></div>')
    expect(result.nearbyText).toBe('Click me')
    expect(result.reactComponents).toBe('<App> <Button>')
    expect(result.selectedText).toBe('Click')
    expect(result.sourceFile).toBe('src/Button.tsx:42')
    expect(result.isFixed).toBe(false)
    expect(result.isMultiSelect).toBe(false)
    expect(result.elementBoundingBoxes).toEqual([{ height: 50, width: 100, x: 10, y: 20 }])
    expect(result.x).toBe(50)
    expect(result.y).toBe(100)
  })

  it('sets comment as payloadCMS.value', () => {
    const pending = createPendingAnnotation()
    const comment = 'This is my comment'
    const result = buildAnnotation(pending, comment)

    expect(result.comment).toBe(comment)
    expect(result.payloadCMS).toEqual({ path: 'button.text', value: comment })
  })

  it('sets id and timestamp using Date.now()', () => {
    const pending = createPendingAnnotation()
    const now = Date.now()
    const result = buildAnnotation(pending, 'comment')

    expect(result.id).toBe(now.toString())
    expect(result.timestamp).toBe(now)
  })

  it('does not include sync metadata (sessionId, status, url)', () => {
    const pending = createPendingAnnotation()
    const result = buildAnnotation(pending, 'comment')

    expect(result.sessionId).toBeUndefined()
    expect(result.status).toBeUndefined()
    expect(result.url).toBeUndefined()
  })

  it('uses the same identity for the same inputs at a fixed time', () => {
    const pending = createPendingAnnotation()
    const comment = 'test'

    const result1 = buildAnnotation(pending, comment)
    const result2 = buildAnnotation(pending, comment)

    expect(result1.id).toBe(result2.id)
    expect(result1.timestamp).toBe(result2.timestamp)
  })

  it('handles optional fields that may be undefined', () => {
    const pending: PendingAnnotation = {
      id: 'pending-456',
      comment: '',
      element: 'div',
      elementPath: '/div',
      payloadCMS: { path: 'path', value: '' },
      timestamp: Date.now(),
      x: 10,
      y: 20,
    }
    const result = buildAnnotation(pending, 'comment')

    expect(result.accessibility).toBeUndefined()
    expect(result.boundingBox).toBeUndefined()
    expect(result.computedStyles).toBeUndefined()
    expect(result.cssClasses).toBeUndefined()
    expect(result.fullPath).toBeUndefined()
    expect(result.isFixed).toBeUndefined()
    expect(result.isMultiSelect).toBeUndefined()
    expect(result.nearbyElements).toBeUndefined()
    expect(result.nearbyText).toBeUndefined()
    expect(result.reactComponents).toBeUndefined()
    expect(result.selectedText).toBeUndefined()
    expect(result.sourceFile).toBeUndefined()
    expect(result.elementBoundingBoxes).toBeUndefined()
  })
})
