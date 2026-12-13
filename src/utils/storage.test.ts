/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  clearAnnotations,
  clearSyncMarkers,
  getUnsyncedAnnotations,
  loadAnnotations,
  loadAllAnnotations,
  saveAnnotations,
  saveAnnotationsWithSyncMarker,
  getStorageKey,
} from './storage.js'

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  describe('getStorageKey', () => {
    it('returns key with correct prefix', () => {
      expect(getStorageKey('/page')).toBe('feedback-annotations-/page')
      expect(getStorageKey('/about')).toBe('feedback-annotations-/about')
    })
  })

  describe('save and load annotations', () => {
    it('saves and loads annotations for a pathname', () => {
      const pathname = '/test-page'
      const annotations = [
        { id: '1', comment: 'First annotation', payloadCMS: { path: 'title', value: 'Hello' }, timestamp: Date.now() },
        { id: '2', comment: 'Second annotation', payloadCMS: { path: 'content', value: 'World' }, timestamp: Date.now() },
      ]

      saveAnnotations(pathname, annotations)
      const loaded = loadAnnotations(pathname)

      expect(loaded).toHaveLength(2)
      expect(loaded[0].comment).toBe('First annotation')
      expect(loaded[1].comment).toBe('Second annotation')
    })

    it('returns empty array when no annotations exist for pathname', () => {
      const loaded = loadAnnotations('/nonexistent')
      expect(loaded).toEqual([])
    })

    it('returns empty array for invalid JSON', () => {
      localStorage.setItem('feedback-annotations-/test', 'invalid json')
      const loaded = loadAnnotations('/test')
      expect(loaded).toEqual([])
    })
  })

  describe('clear annotations', () => {
    it('clears annotations for a pathname', () => {
      const pathname = '/test-page'
      const annotations = [{ id: '1', comment: 'Test', timestamp: Date.now() }]

      saveAnnotations(pathname, annotations)
      expect(loadAnnotations(pathname)).toHaveLength(1)

      clearAnnotations(pathname)
      expect(loadAnnotations(pathname)).toEqual([])
    })
  })

  describe('expiry cutoff', () => {
    it('filters out annotations older than 7 days', ({ onTestFinished }) => {
      vi.useFakeTimers()
      onTestFinished(() => { vi.useRealTimers() })
      const pathname = '/test-page'
      const now = Date.now()
      const sevenDaysInMs = 7 * 24 * 60 * 60 * 1000

      const annotations = [
        { id: '1', comment: 'Recent', timestamp: now },
        { id: '2', comment: 'Old', timestamp: now - sevenDaysInMs - 1000 },
        { id: '3', comment: 'Exactly 7 days', timestamp: now - sevenDaysInMs },
      ]

      saveAnnotations(pathname, annotations)
      const loaded = loadAnnotations(pathname)

      expect(loaded).toHaveLength(2)
      expect(loaded.map((a) => a.comment)).toContain('Recent')
      expect(loaded.map((a) => a.comment)).toContain('Exactly 7 days')
      expect(loaded.map((a) => a.comment)).not.toContain('Old')
    })

    it('keeps annotations without timestamp', () => {
      const pathname = '/test-page'
      const annotations = [
        { id: '1', comment: 'No timestamp', timestamp: Date.now() },
        { id: '2', comment: 'With timestamp', timestamp: Date.now() },
      ]

      saveAnnotations(pathname, annotations)
      const loaded = loadAnnotations(pathname)

      expect(loaded).toHaveLength(2)
    })
  })

  describe('sync marker', () => {
    it('saveAnnotationsWithSyncMarker adds _syncedTo to each annotation', () => {
      const pathname = '/test-page'
      const annotations = [
        { id: '1', comment: 'First', timestamp: Date.now(), payloadCMS: { path: 'x', value: 'y' }, element: 'e', elementPath: 'p', x: 0, y: 0 },
        { id: '2', comment: 'Second', timestamp: Date.now(), payloadCMS: { path: 'x', value: 'y' }, element: 'e', elementPath: 'p', x: 0, y: 0 },
      ] as unknown as import('../types.js').Annotation[]
      const sessionId = 'session-123'

      saveAnnotationsWithSyncMarker(pathname, annotations, sessionId)
      const loaded = loadAnnotations(pathname)

      expect(loaded).toHaveLength(2)
      expect(loaded[0]._syncedTo).toBe('session-123')
      expect(loaded[1]._syncedTo).toBe('session-123')
    })

    it('loadAnnotations reads sync marker', () => {
      const pathname = '/test-page'
      const annotations = [
        { id: '1', comment: 'Test', _syncedTo: 'session-456', timestamp: Date.now(), payloadCMS: { path: 'x', value: 'y' }, element: 'e', elementPath: 'p', x: 0, y: 0 }
      ] as unknown as import('../types.js').Annotation[]

      saveAnnotations(pathname, annotations)
      const loaded = loadAnnotations(pathname)

      expect(loaded[0]._syncedTo).toBe('session-456')
    })

    it('getUnsyncedAnnotations returns annotations without sync marker', () => {
      const pathname = '/test-page'
      const annotations = [
        { id: '1', comment: 'Unsynced', timestamp: Date.now(), payloadCMS: { path: 'x', value: 'y' }, element: 'e', elementPath: 'p', x: 0, y: 0 },
        { id: '2', comment: 'Synced', _syncedTo: 'session-123', timestamp: Date.now(), payloadCMS: { path: 'x', value: 'y' }, element: 'e', elementPath: 'p', x: 0, y: 0 },
      ] as unknown as import('../types.js').Annotation[]

      saveAnnotations(pathname, annotations)
      const unsynced = getUnsyncedAnnotations(pathname)

      expect(unsynced).toHaveLength(1)
      expect(unsynced[0].comment).toBe('Unsynced')
    })

    it('getUnsyncedAnnotations filters by sessionId', () => {
      const pathname = '/test-page'
      const annotations = [
        { id: '1', comment: 'Synced to session A', _syncedTo: 'session-A', timestamp: Date.now(), payloadCMS: { path: 'x', value: 'y' }, element: 'e', elementPath: 'p', x: 0, y: 0 },
        { id: '2', comment: 'Synced to session B', _syncedTo: 'session-B', timestamp: Date.now(), payloadCMS: { path: 'x', value: 'y' }, element: 'e', elementPath: 'p', x: 0, y: 0 },
        { id: '3', comment: 'Unsynced', timestamp: Date.now(), payloadCMS: { path: 'x', value: 'y' }, element: 'e', elementPath: 'p', x: 0, y: 0 },
      ] as unknown as import('../types.js').Annotation[]

      saveAnnotations(pathname, annotations)
      const unsyncedForA = getUnsyncedAnnotations(pathname, 'session-A')

      expect(unsyncedForA).toHaveLength(2)
      expect(unsyncedForA.map((a) => a.comment)).toContain('Synced to session B')
      expect(unsyncedForA.map((a) => a.comment)).toContain('Unsynced')
    })

    it('clearSyncMarkers removes _syncedTo from annotations', () => {
      const pathname = '/test-page'
      const annotations = [
        { id: '1', comment: 'Test', _syncedTo: 'session-123', timestamp: Date.now(), payloadCMS: { path: 'x', value: 'y' }, element: 'e', elementPath: 'p', x: 0, y: 0 }
      ] as unknown as import('../types.js').Annotation[]

      saveAnnotations(pathname, annotations)
      clearSyncMarkers(pathname)
      const loaded = loadAnnotations(pathname)

      expect(loaded[0]._syncedTo).toBeUndefined()
    })
  })

  describe('localStorage quota exceeded or disabled', () => {
    it('gracefully handles quota exceeded (no throw)', () => {
      vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
        throw new Error('QuotaExceededError')
      })

      expect(() => {
        saveAnnotations('/test', [{ id: '1', comment: 'Test', timestamp: Date.now(), payloadCMS: { path: 'x', value: 'y' }, element: 'e', elementPath: 'p', x: 0, y: 0 }])
      }).not.toThrow()
    })

    it('gracefully handles localStorage disabled (no throw)', () => {
      vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
        throw new Error('SecurityError')
      })

      expect(() => {
        saveAnnotations('/test', [{ id: '1', comment: 'Test', timestamp: Date.now(), payloadCMS: { path: 'x', value: 'y' }, element: 'e', elementPath: 'p', x: 0, y: 0 }])
      }).not.toThrow()
    })
  })

  describe('loadAllAnnotations', () => {
    it('loads all annotations across all pages', () => {
      saveAnnotations('/page1', [{ id: '1', comment: 'Page 1', timestamp: Date.now(), payloadCMS: { path: 'x', value: 'y' }, element: 'e', elementPath: 'p', x: 0, y: 0 }])
      saveAnnotations('/page2', [{ id: '2', comment: 'Page 2', timestamp: Date.now(), payloadCMS: { path: 'x', value: 'y' }, element: 'e', elementPath: 'p', x: 0, y: 0 }])

      const all = loadAllAnnotations()

      expect(all.size).toBe(2)
      expect(all.get('/page1')).toHaveLength(1)
      expect(all.get('/page2')).toHaveLength(1)
    })

    it('filters expired annotations', () => {
      const now = Date.now()
      const sevenDaysInMs = 7 * 24 * 60 * 60 * 1000

      const recent = [{ id: '1', comment: 'Recent', timestamp: now, payloadCMS: { path: 'x', value: 'y' }, element: 'e', elementPath: 'p', x: 0, y: 0 }]
      const old = [{ id: '2', comment: 'Old', timestamp: now - sevenDaysInMs - 1000, payloadCMS: { path: 'x', value: 'y' }, element: 'e', elementPath: 'p', x: 0, y: 0 }]

      saveAnnotations('/recent', recent)
      saveAnnotations('/old', old)

      const all = loadAllAnnotations()

      expect(all.get('/recent')).toHaveLength(1)
      expect(all.get('/old')).toBeUndefined()
    })
  })
})