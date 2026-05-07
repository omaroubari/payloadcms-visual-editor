/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest'

import { createEditableAttrs } from './utilities.js'

describe('createEditableAttrs', () => {
  describe('undefined sourceMap', () => {
    it('returns empty object for any path when sourceMap is undefined', () => {
      const editable = createEditableAttrs(undefined)
      expect(editable('any.path')).toEqual({})
      expect(editable('title')).toEqual({})
      expect(editable('hero.heading')).toEqual({})
    })
  })

  describe('path not in sourceMap', () => {
    it('returns empty object when path does not exist in sourceMap', () => {
      const sourceMap = {
        title: 'Hello World',
        'hero.heading': 'Welcome',
      }
      const editable = createEditableAttrs(sourceMap)
      expect(editable('nonexistent')).toEqual({})
      expect(editable('another.path')).toEqual({})
      expect(editable('content')).toEqual({})
    })
  })

  describe('path in sourceMap', () => {
    it('returns data-payload-path attribute when path exists in sourceMap', () => {
      const sourceMap = {
        title: 'Hello World',
        'hero.heading': 'Welcome',
      }
      const editable = createEditableAttrs(sourceMap)
      expect(editable('title')).toEqual({ 'data-payload-path': 'title' })
      expect(editable('hero.heading')).toEqual({ 'data-payload-path': 'hero.heading' })
    })
  })

  describe('empty string value in sourceMap', () => {
    it('returns data-payload-path attribute for empty string values (field exists, editable even if empty)', () => {
      const sourceMap = {
        title: '',
        'hero.subheading': '',
      }
      const editable = createEditableAttrs(sourceMap)
      expect(editable('title')).toEqual({ 'data-payload-path': 'title' })
      expect(editable('hero.subheading')).toEqual({ 'data-payload-path': 'hero.subheading' })
    })
  })

  describe('returned function is reusable', () => {
    it('can be called multiple times with different paths', () => {
      const sourceMap = {
        title: 'Hello',
        description: 'World',
      }
      const editable = createEditableAttrs(sourceMap)
      expect(editable('title')).toEqual({ 'data-payload-path': 'title' })
      expect(editable('description')).toEqual({ 'data-payload-path': 'description' })
      expect(editable('nonexistent')).toEqual({})
    })
  })
})