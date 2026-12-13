'use client'

import { useCallback, useLayoutEffect, useMemo, useSyncExternalStore } from 'react'

import type { Annotation } from '../../types.js'

import { mergeRichText } from '../../utils/merge-rich-text.js'
import { isRichTextValue, type RichTextValue } from '../../utils/rich-text.js'
import { createPreviewStore } from './preview-store.js'

// Writes happen only in browser effects. Server rendering always uses the
// original document, even if several requests share this module.
const store = createPreviewStore()
const serverSnapshot = () => undefined

export function useToolbarPreview(edits: Annotation[], saved: Annotation[]) {
  useLayoutEffect(() => {
    const next = new Map<string, RichTextValue>()
    for (const { payloadCMS } of [...saved, ...edits]) {
      if (payloadCMS && isRichTextValue(payloadCMS.value)) {
        next.set(payloadCMS.path, payloadCMS.value)
      }
    }
    store.setQueue(next)
  }, [edits, saved])
  useLayoutEffect(() => () => store.setQueue(new Map()), [])
}

export function useLiveRichText(path: string | undefined, value: RichTextValue, valid: boolean) {
  useLayoutEffect(() => {
    if (path && valid) {
      store.setLive(path, value)
    }
  }, [path, valid, value])
  useLayoutEffect(() => {
    if (path) {
      return () => store.setLive(path)
    }
  }, [path])
}

export function useRichTextPreview<T extends RichTextValue>(path: string, original: T): T {
  const subscribe = useCallback((notify: () => void) => store.subscribe(path, notify), [path])
  const edit = useSyncExternalStore(subscribe, () => store.read(path), serverSnapshot)
  return useMemo(() => {
    if (!edit || edit === original) {
      return original
    }
    try {
      // Restore populated references and reject stale or unsafe edits.
      return mergeRichText(original, edit) as T
    } catch {
      return original
    }
  }, [edit, original])
}
