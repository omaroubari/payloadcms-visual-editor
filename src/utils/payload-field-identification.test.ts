/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it } from 'vitest'
import { identifyPayloadField } from './payload-field-identification.js'

describe('identifyPayloadField', () => {
  let container: HTMLElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
  })

  describe('Element with data-payload-path on itself', () => {
    it('should return path and name when element has data-payload-path', () => {
      const element = document.createElement('div')
      element.setAttribute('data-payload-path', 'hero.title')
      container.appendChild(element)

      const result = identifyPayloadField(element)

      expect(result).toBeDefined()
      expect(result?.path).toBe('hero.title')
      expect(result?.name).toBe('div hero.title')
    })

    it('should handle element without tag in name fallback', () => {
      const element = document.createElement('span')
      element.setAttribute('data-payload-path', 'fields.subtitle')
      container.appendChild(element)

      const result = identifyPayloadField(element)

      expect(result).toBeDefined()
      expect(result?.path).toBe('fields.subtitle')
      expect(result?.name).toBe('span fields.subtitle')
    })
  })

  describe('Nested child element inside a data-payload-path parent', () => {
    it('should find path from ancestor element', () => {
      const parent = document.createElement('div')
      parent.setAttribute('data-payload-path', 'content.description')
      const child = document.createElement('span')
      parent.appendChild(child)
      container.appendChild(parent)

      const result = identifyPayloadField(child)

      expect(result).toBeDefined()
      expect(result?.path).toBe('content.description')
    })

    it('should work with deeply nested elements', () => {
      const grandparent = document.createElement('section')
      grandparent.setAttribute('data-payload-path', 'blog.post')
      const parent = document.createElement('div')
      const child = document.createElement('p')
      parent.appendChild(child)
      grandparent.appendChild(parent)
      container.appendChild(grandparent)

      const result = identifyPayloadField(child)

      expect(result).toBeDefined()
      expect(result?.path).toBe('blog.post')
    })
  })

  describe('Element without data-payload-path in its ancestry', () => {
    it('should return undefined when no ancestor has data-payload-path', () => {
      const element = document.createElement('div')
      container.appendChild(element)

      const result = identifyPayloadField(element)

      expect(result).toBeUndefined()
    })

    it('should return undefined for nested elements without path marker', () => {
      const parent = document.createElement('div')
      const child = document.createElement('span')
      parent.appendChild(child)
      container.appendChild(parent)

      const result = identifyPayloadField(child)

      expect(result).toBeUndefined()
    })
  })

  describe('Shadow DOM crossing', () => {
    it('should find path on shadow host when element is in shadow root', () => {
      const host = document.createElement('div')
      host.setAttribute('data-payload-path', 'shadow.field')
      container.appendChild(host)

      const shadow = host.attachShadow({ mode: 'open' })
      const shadowContent = document.createElement('span')
      shadowContent.textContent = 'Inside shadow'
      shadow.appendChild(shadowContent)

      const result = identifyPayloadField(shadowContent)

      expect(result).toBeDefined()
      expect(result?.path).toBe('shadow.field')
    })

    it('should cross multiple shadow boundaries', () => {
      const outerHost = document.createElement('div')
      outerHost.setAttribute('data-payload-path', 'outer.path')
      container.appendChild(outerHost)

      const outerShadow = outerHost.attachShadow({ mode: 'open' })
      const innerHost = document.createElement('span')
      outerShadow.appendChild(innerHost)

      const innerShadow = innerHost.attachShadow({ mode: 'open' })
      const deepElement = document.createElement('p')
      deepElement.textContent = 'Deep'
      innerShadow.appendChild(deepElement)

      const result = identifyPayloadField(deepElement)

      expect(result).toBeDefined()
      expect(result?.path).toBe('outer.path')
    })

    it('should return undefined when shadow host has no path', () => {
      const host = document.createElement('div')
      container.appendChild(host)

      const shadow = host.attachShadow({ mode: 'open' })
      const shadowContent = document.createElement('span')
      shadow.appendChild(shadowContent)

      const result = identifyPayloadField(shadowContent)

      expect(result).toBeUndefined()
    })
  })
})