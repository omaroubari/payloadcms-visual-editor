import { describe, expect, it } from 'vitest'

import type { Field } from 'payload'

import { buildSourceMap } from './source-map.js'

function createTextField(name: string): Field {
  return { type: 'text', name, localized: false } as Field
}

function createTextareaField(name: string): Field {
  return { type: 'textarea', name, localized: false } as Field
}

function createGroupField(name: string, fields: Field[]): Field {
  return { type: 'group', name, fields } as Field
}

function createCollapsibleField(label: string, fields: Field[]): Field {
  return { type: 'collapsible', label, fields } as Field
}

function createRowField(fields: Field[]): Field {
  return { type: 'row', fields } as Field
}

function createTabsField(tabs: Array<{ name?: string; fields: Field[] }>): Field {
  return { type: 'tabs', tabs: tabs.map((t) => ({ ...t, label: t.name || 'tab' })) } as Field
}

describe('buildSourceMap', () => {
  describe('nested groups with deep paths', () => {
    it('extracts text from deeply nested groups', () => {
      const fields: Field[] = [
        createGroupField('level1', [
          createGroupField('level2', [createGroupField('level3', [createTextField('deepText')])]),
        ]),
      ]

      const document = {
        level1: {
          level2: {
            level3: {
              deepText: 'deep value',
            },
          },
        },
      }

      const result = buildSourceMap(fields, document)

      expect(result['level1.level2.level3.deepText']).toBe('deep value')
    })

    it('handles unnamed group (passes through)', () => {
      const fields: Field[] = [
        {
          type: 'group',
          fields: [createTextField('innerText')],
        } as Field,
      ]

      const document = {
        innerText: 'value',
      }

      const result = buildSourceMap(fields, document)

      expect(result['innerText']).toBe('value')
    })
  })

  describe('tabs', () => {
    it('handles named tabs', () => {
      const fields: Field[] = [
        createTabsField([
          {
            name: 'tab1',
            fields: [createTextField('field1')],
          },
          {
            name: 'tab2',
            fields: [createTextField('field2')],
          },
        ]),
      ]

      const document = {
        tab1: { field1: 'value1' },
        tab2: { field2: 'value2' },
      }

      const result = buildSourceMap(fields, document)

      expect(result['tab1.field1']).toBe('value1')
      expect(result['tab2.field2']).toBe('value2')
    })

    it('handles unnamed tabs (pass through path)', () => {
      const fields: Field[] = [
        createTabsField([
          {
            name: undefined,
            fields: [createTextField('unnamedField')],
          },
        ]),
      ]

      const document = {
        unnamedField: 'value',
      }

      const result = buildSourceMap(fields, document)

      expect(result['unnamedField']).toBe('value')
    })
  })

  describe('collapsible and row wrappers', () => {
    it('collapsible passes through path', () => {
      const fields: Field[] = [
        createCollapsibleField('collapsible', [createTextField('innerText')]),
      ]

      const document = {
        innerText: 'collapsible value',
      }

      const result = buildSourceMap(fields, document)

      expect(result['innerText']).toBe('collapsible value')
    })

    it('row passes through path', () => {
      const fields: Field[] = [createRowField([createTextField('rowText')])]

      const document = {
        rowText: 'row value',
      }

      const result = buildSourceMap(fields, document)

      expect(result['rowText']).toBe('row value')
    })

    it('nested collapsible within group', () => {
      const fields: Field[] = [
        createGroupField('group', [
          createCollapsibleField('collapsible', [createTextField('nested')]),
        ]),
      ]

      const document = {
        group: {
          nested: 'nested value',
        },
      }

      const result = buildSourceMap(fields, document)

      expect(result['group.nested']).toBe('nested value')
    })
  })

  describe('mixed types', () => {
    it('includes plain text and only includes rich text with a Lexical value', () => {
      const lexical = {
        root: { children: [], direction: null, format: '', indent: 0, type: 'root', version: 1 },
      }
      const fields: Field[] = [
        createTextField('textField'),
        createTextareaField('textareaField'),
        { type: 'select', name: 'selectField', options: ['a', 'b'] } as Field,
        { type: 'richText', name: 'richTextField' } as Field,
        createGroupField('group', [{ type: 'richText', name: 'content' }]),
        { type: 'json', name: 'jsonField' } as Field,
        { type: 'relationship', name: 'relationshipField' } as Field,
        { type: 'upload', name: 'uploadField' } as Field,
        { type: 'array', name: 'arrayField', fields: [] } as Field,
        { type: 'blocks', name: 'blocksField', blocks: [] } as Field,
      ]

      const document = {
        textField: 'text value',
        textareaField: 'textarea value',
        selectField: 'a',
        richTextField: [{ children: [{ text: 'rich' }] }],
        group: { content: lexical },
        jsonField: lexical,
        relationshipField: 'rel-id',
        uploadField: 'file-id',
        arrayField: [],
        blocksField: [],
      }

      const result = buildSourceMap(fields, document)

      expect(result).toEqual({
        'group.content': lexical,
        textField: 'text value',
        textareaField: 'textarea value',
      })
    })
  })

  describe('empty document', () => {
    it('returns empty map for empty document', () => {
      const fields: Field[] = [createTextField('textField')]

      const result = buildSourceMap(fields, {})

      expect(result).toEqual({})
    })

    it('returns empty map for undefined document', () => {
      const fields: Field[] = [createTextField('textField')]

      const result = buildSourceMap(fields, undefined)

      expect(result).toEqual({})
    })

    it('returns empty map for null document', () => {
      const fields: Field[] = [createTextField('textField')]

      const result = buildSourceMap(fields, null)

      expect(result).toEqual({})
    })
  })

  describe('document with null/undefined values at paths', () => {
    it('skips null values', () => {
      const fields: Field[] = [createTextField('textField')]

      const result = buildSourceMap(fields, { textField: null })

      expect(result).toEqual({})
    })

    it('skips undefined values', () => {
      const fields: Field[] = [createTextField('textField')]

      const result = buildSourceMap(fields, { textField: undefined })

      expect(result).toEqual({})
    })

    it('skips non-string values', () => {
      const fields: Field[] = [createTextField('textField')]

      const result = buildSourceMap(fields, { textField: 123 })

      expect(result).toEqual({})
    })
  })

  describe('field names with dots', () => {
    it('handles field names containing dots in path', () => {
      const fields: Field[] = [createTextField('field.with.dots')]

      const result = buildSourceMap(fields, { 'field.with.dots': 'dot value' })

      expect(result['field.with.dots']).toBe('dot value')
    })

    it('handles dots in nested group names', () => {
      const fields: Field[] = [createGroupField('group.name', [createTextField('inner')])]

      const result = buildSourceMap(fields, {
        'group.name': { inner: 'nested dot value' },
      })

      expect(result['group.name.inner']).toBe('nested dot value')
    })
  })
})
