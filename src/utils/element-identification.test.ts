/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { identifyElement } from './element-identification.js'

describe('identifyElement', () => {
  let container: HTMLElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
  })

  afterEach(() => {
    document.body.removeChild(container)
  })

  describe('headings (h1-h6) with text content', () => {
    it('identifies h1 with text content', () => {
      const h1 = document.createElement('h1')
      h1.textContent = 'Main Heading'
      container.appendChild(h1)

      const result = identifyElement(h1)

      expect(result.name).toBe('h1 "Main Heading"')
    })

    it('identifies h2 with text content', () => {
      const h2 = document.createElement('h2')
      h2.textContent = 'Subheading'
      container.appendChild(h2)

      const result = identifyElement(h2)

      expect(result.name).toBe('h2 "Subheading"')
    })

    it('identifies h3-h6 headings', () => {
      const h3 = document.createElement('h3')
      h3.textContent = 'Section Title'
      container.appendChild(h3)

      const result = identifyElement(h3)

      expect(result.name).toBe('h3 "Section Title"')
    })

    it('identifies empty heading', () => {
      const h4 = document.createElement('h4')
      container.appendChild(h4)

      const result = identifyElement(h4)

      expect(result.name).toBe('h4')
    })
  })

  describe('interactive elements', () => {
    it('identifies button with text', () => {
      const button = document.createElement('button')
      button.textContent = 'Click Me'
      container.appendChild(button)

      const result = identifyElement(button)

      expect(result.name).toBe('button "Click Me"')
    })

    it('identifies button with aria-label', () => {
      const button = document.createElement('button')
      button.setAttribute('aria-label', 'Close dialog')
      container.appendChild(button)

      const result = identifyElement(button)

      expect(result.name).toBe('button [Close dialog]')
    })

    it('identifies empty button', () => {
      const button = document.createElement('button')
      container.appendChild(button)

      const result = identifyElement(button)

      expect(result.name).toBe('button')
    })

    it('identifies anchor with text', () => {
      const link = document.createElement('a')
      link.textContent = 'Click here'
      link.href = 'https://example.com'
      container.appendChild(link)

      const result = identifyElement(link)

      expect(result.name).toBe('link "Click here"')
    })

    it('identifies anchor with href only', () => {
      const link = document.createElement('a')
      link.href = 'https://example.com/page'
      container.appendChild(link)

      const result = identifyElement(link)

      expect(result.name).toBe('link to https://example.com/page')
    })

    it('identifies empty anchor', () => {
      const link = document.createElement('a')
      link.href = '#'
      container.appendChild(link)

      const result = identifyElement(link)

      expect(result.name).toBe('link to #')
    })

    it('identifies input with placeholder', () => {
      const input = document.createElement('input')
      input.type = 'text'
      input.placeholder = 'Enter your name'
      container.appendChild(input)

      const result = identifyElement(input)

      expect(result.name).toBe('input "Enter your name"')
    })

    it('identifies input with name attribute', () => {
      const input = document.createElement('input')
      input.type = 'text'
      input.name = 'username'
      container.appendChild(input)

      const result = identifyElement(input)

      expect(result.name).toBe('input [username]')
    })

    it('identifies input by type', () => {
      const input = document.createElement('input')
      input.type = 'email'
      container.appendChild(input)

      const result = identifyElement(input)

      expect(result.name).toBe('email input')
    })

    it('identifies select element', () => {
      const select = document.createElement('select')
      select.name = 'country'
      container.appendChild(select)

      const result = identifyElement(select)

      expect(result.name).toBe('select')
    })

    it('identifies textarea', () => {
      const textarea = document.createElement('textarea')
      textarea.name = 'message'
      container.appendChild(textarea)

      const result = identifyElement(textarea)

      expect(result.name).toBe('textarea')
    })
  })

  describe('SVG elements', () => {
    it('identifies svg icon', () => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      container.appendChild(svg)

      const result = identifyElement(svg)

      expect(result.name).toBe('icon')
    })

    it('identifies svg inside button as button icon', () => {
      container.innerHTML = '<button>Submit<svg></svg></button>'
      const button = container.querySelector('button')!
      const svg = button.querySelector('svg')!

      const result = identifyElement(svg)

      expect(result.name).toBe('icon in "Submit" button')
    })

    it('identifies graphic elements (path, circle, rect, etc.)', () => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      container.appendChild(path)

      const result = identifyElement(path)

      expect(result.name).toBe('graphic element')
    })

    it('identifies graphic inside svg with parent context', () => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g')
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      g.appendChild(path)
      svg.appendChild(g)
      container.appendChild(svg)

      const result = identifyElement(path)

      expect(result.name).toBe('graphic in container')
    })
  })

  describe('generic containers with classes', () => {
    it('identifies div with meaningful class', () => {
      const div = document.createElement('div')
      div.className = 'hero-section primary-content'
      container.appendChild(div)

      const result = identifyElement(div)

      expect(result.name).toBe('hero section')
    })

    it('identifies section element', () => {
      const section = document.createElement('section')
      section.className = 'featured-articles'
      container.appendChild(section)

      const result = identifyElement(section)

      expect(result.name).toBe('featured articles')
    })

    it('identifies article element', () => {
      const article = document.createElement('article')
      article.className = 'blog-post'
      container.appendChild(article)

      const result = identifyElement(article)

      expect(result.name).toBe('blog post')
    })

    it('identifies div without meaningful class as container', () => {
      const div = document.createElement('div')
      container.appendChild(div)

      const result = identifyElement(div)

      expect(result.name).toBe('container')
    })

    it('identifies container with role attribute', () => {
      const div = document.createElement('div')
      div.setAttribute('role', 'navigation')
      container.appendChild(div)

      const result = identifyElement(div)

      expect(result.name).toBe('navigation')
    })

    it('identifies container with aria-label', () => {
      const section = document.createElement('section')
      section.setAttribute('aria-label', 'Main Menu')
      container.appendChild(section)

      const result = identifyElement(section)

      expect(result.name).toBe('section [Main Menu]')
    })
  })

  describe('images and media elements', () => {
    it('identifies image with alt text', () => {
      const img = document.createElement('img')
      img.alt = 'Beautiful sunset'
      container.appendChild(img)

      const result = identifyElement(img)

      expect(result.name).toBe('image "Beautiful sunset"')
    })

    it('identifies image without alt', () => {
      const img = document.createElement('img')
      container.appendChild(img)

      const result = identifyElement(img)

      expect(result.name).toBe('image')
    })

    it('identifies video element', () => {
      const video = document.createElement('video')
      container.appendChild(video)

      const result = identifyElement(video)

      expect(result.name).toBe('video')
    })
  })

  describe('data-element attribute (takes priority)', () => {
    it('uses data-element attribute when present', () => {
      const div = document.createElement('div')
      div.setAttribute('data-element', 'hero-heading')
      div.textContent = 'Hero Heading'
      container.appendChild(div)

      const result = identifyElement(div)

      expect(result.name).toBe('hero-heading')
    })

    it('data-element takes priority over other identification', () => {
      const button = document.createElement('button')
      button.setAttribute('data-element', 'submit-btn')
      button.textContent = 'Submit'
      container.appendChild(button)

      const result = identifyElement(button)

      expect(result.name).toBe('submit-btn')
    })
  })

  describe('path generation', () => {
    it('generates path with element hierarchy', () => {
      const section = document.createElement('section')
      section.className = 'main-content'
      const h1 = document.createElement('h1')
      h1.textContent = 'Title'
      section.appendChild(h1)
      container.appendChild(section)

      const result = identifyElement(h1)

      expect(result.path).toContain('h1')
      expect(result.path).toContain('.main-content')
    })

    it('includes id in path when present', () => {
      const div = document.createElement('div')
      div.id = 'header'
      container.appendChild(div)

      const result = identifyElement(div)

      expect(result.path).toContain('#header')
    })
  })

  describe('shadow DOM', () => {
    it('identifies element inside shadow root', () => {
      const host = document.createElement('div')
      host.id = 'shadow-host'
      container.appendChild(host)

      try {
        const shadow = host.attachShadow({ mode: 'open' })
        const innerDiv = document.createElement('div')
        innerDiv.textContent = 'Shadow content'
        shadow.appendChild(innerDiv)

        const result = identifyElement(innerDiv)

        expect(result.name).toBe('container')
        expect(result.path).toContain('shadow')
      } catch {
        const innerDiv = document.createElement('div')
        innerDiv.textContent = 'Shadow content'
        host.appendChild(innerDiv)

        const result = identifyElement(innerDiv)

        expect(result.name).toBe('container')
      }
    })

    it('identifies element inside shadow root with host match', () => {
      const host = document.createElement('div')
      host.className = 'card-wrapper'
      host.setAttribute('data-element', 'my-card')
      container.appendChild(host)

      const shadow = host.attachShadow({ mode: 'open' })
      const inner = document.createElement('span')
      inner.textContent = 'Content'
      shadow.appendChild(inner)

      const result = identifyElement(inner)

      expect(result.name).toBe('my-card')
    })
  })
})