import { describe, expect, it } from 'vitest'

import { parsePatches } from './parse-patches.js'
import { PatchFieldError } from './payloadcms-patches.js'

describe('parsePatches', () => {
  it('keeps typed values and order while discarding extraneous client metadata', () => {
    const value = { root: { type: 'root', children: [{ type: 'text', text: 'Hello' }] } }
    expect(
      parsePatches([
        { fieldType: 'richText', path: 'title', value: '' },
        { fieldType: 'text', path: 'layout.0.header', value },
        { path: 'title', value: '  Final  ' },
      ]),
    ).toEqual([
      { path: 'title', value: '' },
      { path: 'layout.0.header', value },
      { path: 'title', value: '  Final  ' },
    ])
  })

  it('rejects malformed batches and entries without a usable field path', () => {
    for (const input of [null, {}, [], [null], [123], [[]], [new Date()], [{}]]) {
      expect(() => parsePatches(input)).toThrow(Error)
      expect(() => parsePatches(input)).not.toThrow(PatchFieldError)
    }
  })

  it('never silently normalizes malformed paths', () => {
    for (const path of [null, 2, '', ' ', '.title', 'title.', 'a..b', ' a', 'a. b', 'a.b ']) {
      expect(() => parsePatches([{ path, value: 'x' }])).toThrow('Patch path')
    }
  })

  it('reports all malformed values and unsupported operations by field', () => {
    const invalid = [
      { path: 'title', value: 123 },
      { path: 'missing' },
      { path: 'body', value: { root: { type: 'root', children: [null] } } },
      { op: 'add', path: 'heading', value: 'x' },
      { op: 'replace', path: 'description', value: 'x' },
    ]
    const parse = () => parsePatches([{ path: 'valid', value: 'x' }, ...invalid])
    expect(parse).toThrow(PatchFieldError)
    expect(parse).toThrow(
      expect.objectContaining({
        errors: invalid.map(({ path }) => ({ message: expect.any(String), path })),
      }),
    )
  })
})
