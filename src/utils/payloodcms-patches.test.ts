import { describe, expect, it } from 'vitest'

import type { Annotation, PayloadCMSPatch } from '../types.js'

import {
  applyPatchesToDocument,
  buildPatchedUpdateData,
  generatePatches,
} from './payloodcms-patches.js'

function createAnnotation(path: string, value: string): Annotation {
  return {
    id: 'test-id',
    comment: '',
    element: 'div',
    elementPath: '/div',
    payloadCMS: { path, value },
    timestamp: Date.now(),
    x: 0,
    y: 0,
  }
}

describe('generatePatches', () => {
  it('generates patches from annotations', () => {
    const annotations = [
      createAnnotation('field1', 'value1'),
      createAnnotation('field2', 'value2'),
    ]

    const result = generatePatches(annotations)

    expect(result).toHaveLength(2)
    expect(result).toContainEqual({ path: 'field1', value: 'value1' })
    expect(result).toContainEqual({ path: 'field2', value: 'value2' })
  })

  it('handles empty annotations array', () => {
    const result = generatePatches([])

    expect(result).toEqual([])
  })

  it('last-write-wins for multiple annotations with same path', () => {
    const annotations = [
      createAnnotation('field', 'first'),
      createAnnotation('field', 'second'),
    ]

    const result = generatePatches(annotations)

    expect(result).toHaveLength(2)
    expect(result[0].value).toBe('first')
    expect(result[1].value).toBe('second')
  })
})

describe('applyPatchesToDocument', () => {
  it('applies single patch to document', () => {
    const document = { field: 'original' }
    const patches: PayloadCMSPatch[] = [{ path: 'field', value: 'updated' }]

    const result = applyPatchesToDocument(document, patches)

    expect(result.field).toBe('updated')
  })

  it('handles numeric path segments (array access)', () => {
    const document = { items: ['first', 'second', 'third'] }
    const patches: PayloadCMSPatch[] = [{ path: 'items.1', value: 'updated' }]

    const result = applyPatchesToDocument(document, patches)

    expect(result.items[1]).toBe('updated')
    expect(result.items[0]).toBe('first')
    expect(result.items[2]).toBe('third')
  })

  it('handles deeply nested groups', () => {
    const document = {
      level1: {
        level2: {
          level3: {
            field: 'deep value',
          },
        },
      },
    }
    const patches: PayloadCMSPatch[] = [
      { path: 'level1.level2.level3.field', value: 'new deep value' },
    ]

    const result = applyPatchesToDocument(document, patches)

    expect(result.level1.level2.level3.field).toBe('new deep value')
  })

  it('throws when document has null at path', () => {
    const document = { field: null }
    const patches: PayloadCMSPatch[] = [{ path: 'field', value: 'new value' }]

    expect(() => applyPatchesToDocument(document, patches)).toThrow(
      'must resolve to an existing string field',
    )
  })

  it('throws when document has undefined at path', () => {
    const document = { field: undefined }
    const patches: PayloadCMSPatch[] = [{ path: 'field', value: 'new value' }]

    expect(() => applyPatchesToDocument(document, patches)).toThrow(
      'must resolve to an existing string field',
    )
  })

  it('throws when path does not exist', () => {
    const document = { existing: 'value' }
    const patches: PayloadCMSPatch[] = [{ path: 'nonexistent', value: 'new' }]

    expect(() => applyPatchesToDocument(document, patches)).toThrow(
      'must resolve to an existing string field',
    )
  })

  it('applies multiple patches to same field', () => {
    const document = { field: 'original' }
    const patches: PayloadCMSPatch[] = [
      { path: 'field', value: 'first' },
      { path: 'field', value: 'second' },
    ]

    const result = applyPatchesToDocument(document, patches)

    expect(result.field).toBe('second')
  })

  it('applies patches to different fields', () => {
    const document = { field1: 'value1', field2: 'value2' }
    const patches: PayloadCMSPatch[] = [
      { path: 'field1', value: 'updated1' },
      { path: 'field2', value: 'updated2' },
    ]

    const result = applyPatchesToDocument(document, patches)

    expect(result.field1).toBe('updated1')
    expect(result.field2).toBe('updated2')
  })

  it('handles empty patches array', () => {
    const document = { field: 'original' }

    const result = applyPatchesToDocument(document, [])

    expect(result).toEqual(document)
  })

  it('does not mutate original document', () => {
    const document = { field: 'original' }
    const patches: PayloadCMSPatch[] = [{ path: 'field', value: 'updated' }]

    const result = applyPatchesToDocument(document, patches)

    expect(document.field).toBe('original')
    expect(result.field).toBe('updated')
  })
})

describe('buildPatchedUpdateData', () => {
  it('extracts only root-level modified fields', () => {
    const document = {
      field1: 'original1',
      field2: 'original2',
    }
    const patches: PayloadCMSPatch[] = [
      { path: 'field1', value: 'updated1' },
    ]

    const result = buildPatchedUpdateData(document, patches)

    expect(result).toEqual({ field1: 'updated1' })
    expect(result.field2).toBeUndefined()
  })

  it('nested path patches produce correct root-level grouping', () => {
    const document = {
      level1: {
        inner: 'original',
      },
    }
    const patches: PayloadCMSPatch[] = [
      { path: 'level1.inner', value: 'updated' },
    ]

    const result = buildPatchedUpdateData(document, patches)

    expect(result).toEqual({ level1: { inner: 'updated' } })
  })

  it('groups multiple patches to same root', () => {
    const document = {
      group: {
        field1: 'original1',
        field2: 'original2',
      },
    }
    const patches: PayloadCMSPatch[] = [
      { path: 'group.field1', value: 'updated1' },
      { path: 'group.field2', value: 'updated2' },
    ]

    const result = buildPatchedUpdateData(document, patches)

    expect(result).toEqual({
      group: { field1: 'updated1', field2: 'updated2' },
    })
  })

  it('handles patches to different root fields', () => {
    const document = {
      root1: { inner: 'val1' },
      root2: { inner: 'val2' },
    }
    const patches: PayloadCMSPatch[] = [
      { path: 'root1.inner', value: 'new1' },
      { path: 'root2.inner', value: 'new2' },
    ]

    const result = buildPatchedUpdateData(document, patches)

    expect(result).toEqual({
      root1: { inner: 'new1' },
      root2: { inner: 'new2' },
    })
  })

  it('handles empty patches array', () => {
    const document = { field: 'value' }

    const result = buildPatchedUpdateData(document, [])

    expect(result).toEqual({})
  })
})