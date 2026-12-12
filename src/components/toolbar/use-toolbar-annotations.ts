import { useEffect, useRef, useState } from 'react'

import type { Annotation } from '../../types.js'

import {
  clearSessionId,
  getStorageKey,
  loadAllAnnotations,
  loadAnnotations,
  loadContentEdits,
  loadSessionId,
  saveAnnotations,
  saveAnnotationsWithSyncMarker,
  saveContentEdits,
  saveSessionId,
} from '../../utils/storage.js'
import { createSession, getSession, syncAnnotation } from '../../utils/sync.js'

function isRenderableAnnotation(annotation: Annotation): boolean {
  return annotation.status !== 'resolved' && annotation.status !== 'dismissed'
}

export function useToolbarAnnotations({
  endpoint,
  initialSessionId,
  mounted,
  onSessionCreated,
  pathname,
}: {
  endpoint?: string
  initialSessionId?: string
  mounted: boolean
  onSessionCreated?: (sessionId: string) => void
  pathname: string
}) {
  const [designAnnotations, setDesignAnnotations] = useState<Annotation[]>([])
  const [contentEdits, setContentEdits] = useState<Annotation[]>([])
  // Server sync state
  const [currentSessionId, setCurrentSessionId] = useState<null | string>(initialSessionId ?? null)
  const sessionInitializedRef = useRef(false)
  const [connectionStatus, setConnectionStatus] = useState<
    'connected' | 'connecting' | 'disconnected'
  >(endpoint ? 'connecting' : 'disconnected')

  const prevConnectionStatusRef = useRef<null | typeof connectionStatus>(null)

  useEffect(() => {
    const stored = loadAnnotations(pathname).filter(isRenderableAnnotation)
    setDesignAnnotations(stored.filter((annotation) => !annotation.payloadCMS?.path))
    const edits = loadContentEdits(pathname)
    const storedEditIds = new Set(edits.map((edit) => edit.id))
    setContentEdits([
      ...edits,
      ...stored.filter((edit) => edit.payloadCMS?.path && !storedEditIds.has(edit.id)),
    ])
  }, [pathname])

  // Initialize server session (when endpoint is provided)
  useEffect(() => {
    if (!endpoint || !mounted || sessionInitializedRef.current) {
      return
    }
    sessionInitializedRef.current = true
    setConnectionStatus('connecting')

    const initSession = async () => {
      try {
        // Check for stored session ID to rejoin on refresh
        const storedSessionId = loadSessionId(pathname)
        const sessionIdToJoin = initialSessionId || storedSessionId
        let sessionEstablished = false

        if (sessionIdToJoin) {
          // Join existing session - server annotations are authoritative
          try {
            const session = await getSession(endpoint, sessionIdToJoin)
            setCurrentSessionId(session.id)
            setConnectionStatus('connected')
            saveSessionId(pathname, session.id)
            sessionEstablished = true

            // Find local annotations that need to be synced:
            // 1. Annotations never synced to any session
            // 2. Annotations synced to a different session
            // 3. Annotations marked as synced to THIS session but missing from server
            //    (handles server-side deletion)
            const allLocalAnnotations = loadAnnotations(pathname).filter((a) => !a.payloadCMS?.path)
            const serverAnnotations = session.annotations.filter((a) => !a.payloadCMS?.path)
            const serverIds = new Set(serverAnnotations.map((a) => a.id))
            const localToMerge = allLocalAnnotations.filter((a) => {
              // If it exists on server, don't re-upload
              if (serverIds.has(a.id)) {
                return false
              }
              // Otherwise, needs to be synced (whether never synced, synced elsewhere, or missing from server)
              return true
            })

            // Sync unsynced local annotations to this session
            if (localToMerge.length > 0) {
              const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
              const pageUrl = `${baseUrl}${pathname}`

              const results = await Promise.allSettled(
                localToMerge.map((annotation) =>
                  syncAnnotation(endpoint, session.id, {
                    ...annotation,
                    sessionId: session.id,
                    url: pageUrl,
                  }),
                ),
              )

              const syncedAnnotations = results.map((result, i) => {
                if (result.status === 'fulfilled') {
                  return result.value
                }
                console.warn('[Agentation] Failed to sync annotation:', result.reason)
                return localToMerge[i]
              })

              // Mark merged annotations as synced
              const allAnnotations = [...serverAnnotations, ...syncedAnnotations]
              setDesignAnnotations(allAnnotations.filter(isRenderableAnnotation))
              saveAnnotationsWithSyncMarker(
                pathname,
                allAnnotations.filter(isRenderableAnnotation),
                session.id,
              )
            } else {
              setDesignAnnotations(serverAnnotations.filter(isRenderableAnnotation))
              saveAnnotationsWithSyncMarker(
                pathname,
                serverAnnotations.filter(isRenderableAnnotation),
                session.id,
              )
            }
          } catch (joinError) {
            // Session doesn't exist or expired - will create new below
            console.warn('[Agentation] Could not join session, creating new:', joinError)
            // Clear the stored session ID since it's invalid
            clearSessionId(pathname)
            // sessionEstablished remains false, will create new session
          }
        }

        // Create new session if we don't have one yet (either no stored ID, or rejoin failed)
        if (!sessionEstablished) {
          // Create new session for current page
          const currentUrl = typeof window !== 'undefined' ? window.location.href : '/'
          const session = await createSession(endpoint, currentUrl)
          setCurrentSessionId(session.id)
          setConnectionStatus('connected')
          saveSessionId(pathname, session.id)
          onSessionCreated?.(session.id)

          // Only sync annotations that have never been synced (no _syncedTo marker)
          const allAnnotations = loadAllAnnotations<Annotation>()
          const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''

          // Sync annotations from all pages in parallel
          const syncPromises: Promise<void>[] = []
          for (const [pagePath, annotations] of allAnnotations) {
            // Filter to only unsynced annotations
            const unsyncedAnnotations = annotations.filter(
              (a) => !a.payloadCMS?.path && !a._syncedTo,
            )
            if (unsyncedAnnotations.length === 0) {
              continue
            }

            const pageUrl = `${baseUrl}${pagePath}`
            const isCurrentPage = pagePath === pathname

            syncPromises.push(
              (async () => {
                try {
                  // Use current session for current page, create new sessions for other pages
                  const targetSession = isCurrentPage
                    ? session
                    : await createSession(endpoint, pageUrl)

                  const results = await Promise.allSettled(
                    unsyncedAnnotations.map((annotation) =>
                      syncAnnotation(endpoint, targetSession.id, {
                        ...annotation,
                        sessionId: targetSession.id,
                        url: pageUrl,
                      }),
                    ),
                  )

                  // Mark synced annotations and update local state for current page
                  const syncedAnnotations = results.map((result, i) => {
                    if (result.status === 'fulfilled') {
                      return result.value
                    }
                    console.warn('[Agentation] Failed to sync annotation:', result.reason)
                    return unsyncedAnnotations[i]
                  })

                  const renderableSyncedAnnotations =
                    syncedAnnotations.filter(isRenderableAnnotation)

                  const originalIds = new Set(unsyncedAnnotations.map((a) => a.id))
                  if (isCurrentPage) {
                    setDesignAnnotations((prev) => {
                      const newDuringSync = prev.filter((a) => !originalIds.has(a.id))
                      return [...renderableSyncedAnnotations, ...newDuringSync]
                    })
                  } else {
                    const retained = loadAnnotations(pagePath).filter((a) => !originalIds.has(a.id))
                    saveAnnotations(pagePath, [
                      ...retained,
                      ...renderableSyncedAnnotations.map((a) => ({
                        ...a,
                        _syncedTo: targetSession.id,
                      })),
                    ])
                  }
                } catch (err) {
                  console.warn(`[Agentation] Failed to sync annotations for ${pagePath}:`, err)
                }
              })(),
            )
          }

          await Promise.allSettled(syncPromises)
        }
      } catch (error) {
        // Network error - continue in local-only mode
        setConnectionStatus('disconnected')
        console.warn('[Agentation] Failed to initialize session, using local storage:', error)
      }
    }

    void initSession()
  }, [endpoint, initialSessionId, mounted, onSessionCreated, pathname])

  // Sync local annotations when connection is restored
  useEffect(() => {
    if (!endpoint || !mounted) {
      return
    }

    // Check if we just reconnected (was disconnected, now connected)
    const wasDisconnected = prevConnectionStatusRef.current === 'disconnected'
    const isNowConnected = connectionStatus === 'connected'
    prevConnectionStatusRef.current = connectionStatus

    if (wasDisconnected && isNowConnected) {
      // Sync any local annotations that aren't on the server
      const syncLocalAnnotations = async () => {
        try {
          const localAnnotations = loadAnnotations(pathname).filter((a) => !a.payloadCMS?.path)
          if (localAnnotations.length === 0) {
            return
          }

          const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
          const pageUrl = `${baseUrl}${pathname}`

          // Get or create session
          let sessionId = currentSessionId
          let serverAnnotations: Annotation[] = []

          if (sessionId) {
            // Try to get existing session
            try {
              const session = await getSession(endpoint, sessionId)
              serverAnnotations = session.annotations.filter((a) => !a.payloadCMS?.path)
            } catch {
              // Session doesn't exist anymore, create new one
              sessionId = null
            }
          }

          if (!sessionId) {
            // Create new session
            const newSession = await createSession(endpoint, pageUrl)
            sessionId = newSession.id
            setCurrentSessionId(sessionId)
            saveSessionId(pathname, sessionId)
          }

          // Find annotations that need syncing
          const serverIds = new Set(serverAnnotations.map((a) => a.id))
          const unsyncedLocal = localAnnotations.filter((a) => !serverIds.has(a.id))

          if (unsyncedLocal.length > 0) {
            const results = await Promise.allSettled(
              unsyncedLocal.map((annotation) =>
                syncAnnotation(endpoint, sessionId, {
                  ...annotation,
                  sessionId,
                  url: pageUrl,
                }),
              ),
            )

            const syncedAnnotations = results.map((result, i) => {
              if (result.status === 'fulfilled') {
                return result.value
              }
              console.warn('[Agentation] Failed to sync annotation on reconnect:', result.reason)
              return unsyncedLocal[i]
            })

            // Update local state with server + synced annotations
            const allAnnotations = [...serverAnnotations, ...syncedAnnotations]
            const renderableAnnotations = allAnnotations.filter(isRenderableAnnotation)
            setDesignAnnotations(renderableAnnotations)
            saveAnnotationsWithSyncMarker(pathname, renderableAnnotations, sessionId)
          }
        } catch (err) {
          console.warn('[Agentation] Failed to sync on reconnect:', err)
        }
      }

      void syncLocalAnnotations()
    }
  }, [connectionStatus, endpoint, mounted, currentSessionId, pathname])

  useEffect(() => {
    if (mounted) {
      saveContentEdits(pathname, contentEdits)
    }
  }, [contentEdits, mounted, pathname])

  // Save design annotations with their session markers.
  useEffect(() => {
    if (mounted && designAnnotations.length > 0) {
      if (currentSessionId) {
        // Connected to session - save with sync marker to prevent re-upload on refresh
        saveAnnotationsWithSyncMarker(pathname, designAnnotations, currentSessionId)
      } else {
        // Not connected - save without markers (will sync when connected)
        saveAnnotations(pathname, designAnnotations)
      }
    } else if (mounted && designAnnotations.length === 0) {
      localStorage.removeItem(getStorageKey(pathname))
    }
  }, [designAnnotations, pathname, mounted, currentSessionId])

  return {
    connectionStatus,
    contentEdits,
    currentSessionId,
    designAnnotations,
    setContentEdits,
    setDesignAnnotations,
  }
}
