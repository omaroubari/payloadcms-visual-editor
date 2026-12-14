import type { Field } from 'payload'

import { describe, expect, it } from 'vitest'

import { buildEditableFieldMap, buildSourceMap } from './source-map.js'

function createTextField(name: string): Field {
  return { name, type: 'text', localized: false } as Field
}

function createTextareaField(name: string): Field {
  return { name, type: 'textarea', localized: false } as Field
}

function createGroupField(name: string, fields: Field[]): Field {
  return { name, type: 'group', fields } as Field
}

function createCollapsibleField(label: string, fields: Field[]): Field {
  return { type: 'collapsible', fields, label } as Field
}

function createRowField(fields: Field[]): Field {
  return { type: 'row', fields } as Field
}

function createTabsField(tabs: Array<{ fields: Field[]; name?: string }>): Field {
  return { type: 'tabs', tabs: tabs.map((t) => ({ ...t, label: t.name || 'tab' })) } as Field
}

describe('buildEditableFieldMap', () => {
  const lexical = { root: { type: 'root', children: [], version: 1 } }

  it('preserves the declared type when different fields have identical values', () => {
    const fields: Field[] = [
      createTextField('title'),
      createGroupField('hero', [createTextareaField('summary')]),
      { name: 'body', type: 'richText' },
      { name: 'metadata', type: 'json' },
      { name: 'category', type: 'select', options: ['Same'] },
    ]
    const document = {
      body: lexical,
      category: 'Same',
      hero: { summary: 'Same' },
      metadata: lexical,
      title: 'Same',
    }

    expect(buildEditableFieldMap(fields, document)).toEqual({
      body: { type: 'richText', value: lexical },
      'hero.summary': { type: 'textarea', value: 'Same' },
      title: { type: 'text', value: 'Same' },
    })
  })

  it('uses the matching block schema and maps nested fields by row index', () => {
    const fields: Field[] = [
      {
        name: 'layout',
        type: 'blocks',
        blocks: [
          {
            slug: 'content',
            fields: [
              {
                name: 'items',
                type: 'array',
                fields: [createTextField('label'), { name: 'body', type: 'richText' }],
              },
            ],
          },
          { slug: 'banner', fields: [{ name: 'body', type: 'json' }] },
        ],
      },
    ]
    const document = {
      layout: [
        { blockType: 'banner', body: lexical },
        { blockType: 'unknown', items: [{ body: lexical }] },
        { blockType: 'content', items: [null, { body: lexical, label: 'Editable' }] },
      ],
    }

    expect(buildEditableFieldMap(fields, document)).toEqual({
      'layout.2.items.1.body': { type: 'richText', value: lexical },
      'layout.2.items.1.label': { type: 'text', value: 'Editable' },
    })
    expect(buildSourceMap(fields, document)).toEqual({
      'layout.2.items.1.body': lexical,
      'layout.2.items.1.label': 'Editable',
    })
  })

  it('ignores inherited document fields and has no inherited paths', () => {
    const document: unknown = Object.create({ title: 'Inherited' })
    const fields = buildEditableFieldMap([createTextField('title')], document)
    expect(Object.keys(fields)).toEqual([])
    expect('constructor' in fields).toBe(false)
    expect('__proto__' in fields).toBe(false)
  })
})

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
        root: { type: 'root', children: [], direction: null, format: '', indent: 0, version: 1 },
      }
      const fields: Field[] = [
        createTextField('textField'),
        createTextareaField('textareaField'),
        { name: 'selectField', type: 'select', options: ['a', 'b'] } as Field,
        { name: 'richTextField', type: 'richText' } as Field,
        createGroupField('group', [{ name: 'content', type: 'richText' }]),
        { name: 'jsonField', type: 'json' } as Field,
        { name: 'relationshipField', type: 'relationship' } as Field,
        { name: 'uploadField', type: 'upload' } as Field,
        { name: 'arrayField', type: 'array', fields: [] } as Field,
        { name: 'blocksField', type: 'blocks', blocks: [] } as Field,
      ]

      const document = {
        arrayField: [],
        blocksField: [],
        group: { content: lexical },
        jsonField: lexical,
        relationshipField: 'rel-id',
        richTextField: [{ children: [{ text: 'rich' }] }],
        selectField: 'a',
        textareaField: 'textarea value',
        textField: 'text value',
        uploadField: 'file-id',
      }

      const result = buildSourceMap(fields, document)

      expect(result).toEqual({
        'group.content': lexical,
        textareaField: 'textarea value',
        textField: 'text value',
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
