// =============================================================================
// Storage Utilities
// =============================================================================
//
// TODO: Abstract this to accept a StorageAdapter interface for custom storage
// (IndexedDB, API backend, etc.)
//

import type { Annotation } from '../types.js'

const STORAGE_PREFIX = 'feedback-annotations-'
const DEFAULT_RETENTION_DAYS = 7

export function getStorageKey(pathname: string): string {
  return `${STORAGE_PREFIX}${pathname}`
}

export function loadAnnotations<T = Annotation>(pathname: string): T[] {
  return loadStoredAnnotations<T>(getStorageKey(pathname))
}

export function loadContentEdits(pathname: string): Annotation[] {
  return loadStoredAnnotations<Annotation>(`payload-content-edits-${pathname}`)
}

export function saveContentEdits(pathname: string, edits: Annotation[]): void {
  const key = `payload-content-edits-${pathname}`
  try {
    if (edits.length > 0) {
      localStorage.setItem(key, JSON.stringify(edits))
    } else {
      localStorage.removeItem(key)
    }
  } catch {
    // Storage may be unavailable.
  }
}

function loadStoredAnnotations<T>(key: string): T[] {
  if (typeof window === 'undefined') {
    return []
  }
  try {
    const stored = localStorage.getItem(key)
    if (!stored) {
      return []
    }
    const data = JSON.parse(stored)
    const cutoff = Date.now() - DEFAULT_RETENTION_DAYS * 24 * 60 * 60 * 1000
    return data.filter((a: { timestamp?: number }) => !a.timestamp || a.timestamp >= cutoff)
  } catch {
    return []
  }
}

export function saveAnnotations<T = Annotation>(pathname: string, annotations: T[]): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    localStorage.setItem(getStorageKey(pathname), JSON.stringify(annotations))
  } catch {
    // localStorage might be full or disabled
  }
}

export function clearAnnotations(pathname: string): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    localStorage.removeItem(getStorageKey(pathname))
  } catch {
    // ignore
  }
}

/**
 * Load all annotations from localStorage across all pages.
 * Returns a map of pathname -> annotations.
 */
export function loadAllAnnotations<T = Annotation>(): Map<string, T[]> {
  const result = new Map<string, T[]>()
  if (typeof window === 'undefined') {
    return result
  }

  try {
    const cutoff = Date.now() - DEFAULT_RETENTION_DAYS * 24 * 60 * 60 * 1000
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(STORAGE_PREFIX)) {
        const pathname = key.slice(STORAGE_PREFIX.length)
        const stored = localStorage.getItem(key)
        if (stored) {
          const data = JSON.parse(stored)
          const filtered = data.filter(
            (a: { timestamp?: number }) => !a.timestamp || a.timestamp >= cutoff,
          )
          if (filtered.length > 0) {
            result.set(pathname, filtered)
          }
        }
      }
    }
  } catch {
    // ignore errors
  }

  return result
}

// =============================================================================
// Sync Marker Utilities
// =============================================================================
//
// These helpers manage the `_syncedTo` field on annotations, which tracks
// whether an annotation has been synced to a particular session/destination.
// The underscore prefix indicates this is an internal field.
//

type AnnotationWithSyncMarker = { _syncedTo?: string } & Annotation

/**
 * Save annotations with a sync marker indicating they've been synced to a session.
 * Adds `_syncedTo: sessionId` to each annotation before saving.
 */
export function saveAnnotationsWithSyncMarker(
  pathname: string,
  annotations: Annotation[],
  sessionId: string,
): void {
  const marked = annotations.map((annotation) => ({
    ...annotation,
    _syncedTo: sessionId,
  }))
  saveAnnotations(pathname, marked)
}

/**
 * Get annotations that haven't been synced to the given session.
 * Returns annotations without a `_syncedTo` marker, or with a different session ID.
 * If no sessionId provided, returns annotations without any sync marker.
 */
export function getUnsyncedAnnotations(pathname: string, sessionId?: string): Annotation[] {
  const annotations = loadAnnotations<AnnotationWithSyncMarker>(pathname)
  return annotations.filter((annotation) => {
    if (!annotation._syncedTo) {
      return true
    }
    if (sessionId && annotation._syncedTo !== sessionId) {
      return true
    }
    return false
  })
}

/**
 * Remove `_syncedTo` markers from all annotations for a pathname.
 * Useful when resetting sync state or changing sync destination.
 */
export function clearSyncMarkers(pathname: string): void {
  const annotations = loadAnnotations<AnnotationWithSyncMarker>(pathname)
  const cleaned = annotations.map((annotation) => {
    const { _syncedTo, ...rest } = annotation
    return rest as Annotation
  })
  saveAnnotations(pathname, cleaned)
}

// =============================================================================
// Session Storage
// =============================================================================

const SESSION_PREFIX = 'agentation-session-'

export function getSessionStorageKey(pathname: string): string {
  return `${SESSION_PREFIX}${pathname}`
}

export function loadSessionId(pathname: string): null | string {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    return localStorage.getItem(getSessionStorageKey(pathname))
  } catch {
    return null
  }
}

export function saveSessionId(pathname: string, sessionId: string): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    localStorage.setItem(getSessionStorageKey(pathname), sessionId)
  } catch {
    // localStorage might be full or disabled
  }
}

export function clearSessionId(pathname: string): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    localStorage.removeItem(getSessionStorageKey(pathname))
  } catch {
    // ignore
  }
}

// =============================================================================
// Toolbar Visibility (per-tab session)
// =============================================================================

const TOOLBAR_HIDDEN_SESSION_KEY = `${SESSION_PREFIX}toolbar-hidden`

export function loadToolbarHidden(): boolean {
  if (typeof window === 'undefined') {
    return false
  }
  try {
    return sessionStorage.getItem(TOOLBAR_HIDDEN_SESSION_KEY) === '1'
  } catch {
    return false
  }
}

export function saveToolbarHidden(hidden: boolean): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    if (hidden) {
      sessionStorage.setItem(TOOLBAR_HIDDEN_SESSION_KEY, '1')
    } else {
      sessionStorage.removeItem(TOOLBAR_HIDDEN_SESSION_KEY)
    }
  } catch {
    // ignore
  }
}
