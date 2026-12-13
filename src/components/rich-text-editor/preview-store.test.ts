import { describe, expect, it, vi } from 'vitest'

import { createPreviewStore } from './preview-store.js'

const doc = (text: string) => ({ root: { type: 'root', children: [{ type: 'text', text }] } })

describe('standalone rich text preview store', () => {
  it('notifies only subscribers to the changed field and unsubscribes on cleanup', () => {
    const store = createPreviewStore()
    const header = vi.fn()
    const item = vi.fn()
    const unsubscribe = store.subscribe('header', header)
    store.subscribe('items.0.richText', item)
    const value = doc('First')
    store.setQueue(new Map([['header', value]]))
    store.setQueue(new Map([['header', value]]))
    expect(header).toHaveBeenCalledTimes(1)
    unsubscribe()
    store.setQueue(new Map())
    expect(header).toHaveBeenCalledTimes(1)
    expect(item).not.toHaveBeenCalled()
    expect(store.read('header')).toBeUndefined()
  })

  it('restores staged content on cancel and keeps the applied value when the dialog closes', () => {
    const store = createPreviewStore()
    const staged = doc('Staged')
    const edit = doc('Editing')
    store.setQueue(new Map([['header', staged]]))
    store.setLive('header', edit)
    expect(store.read('header')).toBe(edit)
    store.setLive('header')
    expect(store.read('header')).toBe(staged)
    store.setLive('header', edit)
    store.setQueue(new Map([['header', edit]]))
    store.setLive('header')
    expect(store.read('header')).toBe(edit)
  })
})
