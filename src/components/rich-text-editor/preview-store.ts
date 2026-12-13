import type { RichTextValue } from '../../utils/rich-text.js'

// Each path has a single effective value. Temporary typing takes precedence
// over the toolbar queue, which in turn takes precedence over the server.
export function createPreviewStore() {
  const listeners = new Map<string, Set<() => void>>()
  let queued = new Map<string, RichTextValue>()
  let live: { path: string; value: RichTextValue } | undefined

  function read(path: string) {
    return live?.path === path ? live.value : queued.get(path)
  }

  function notify(path: string) {
    listeners.get(path)?.forEach((listener) => listener())
  }

  return {
    read,
    setLive(path: string, value?: RichTextValue) {
      const previous = live
      if (!value && previous?.path !== path) {
        return
      }
      live = value ? { path, value } : undefined
      if (previous && previous.path !== path) {
        notify(previous.path)
      }
      if (previous?.value !== value || previous?.path !== path) {
        notify(path)
      }
    },
    setQueue(next: Map<string, RichTextValue>) {
      const previous = queued
      queued = next
      for (const path of new Set([...next.keys(), ...previous.keys()])) {
        if (live?.path !== path && previous.get(path) !== next.get(path)) {
          notify(path)
        }
      }
    },
    subscribe(path: string, listener: () => void) {
      const group = listeners.get(path) ?? new Set()
      listeners.set(path, group)
      group.add(listener)
      return () => {
        group.delete(listener)
        if (!group.size) {
          listeners.delete(path)
        }
      }
    },
  }
}
