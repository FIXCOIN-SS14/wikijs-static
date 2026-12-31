import { describe, it, expect } from 'vitest'
import { tocItems } from '../lib/toc.js'

describe('tocItems', () => {
  it('keeps h2–h6 and drops h1', () => {
    const items = tocItems([
      { level: 1, text: 'Page', id: 'page' },
      { level: 2, text: 'Setup', id: 'setup' },
      { level: 3, text: 'Details', id: 'details' },
      { level: 7, text: 'Odd', id: 'odd' }
    ])
    expect(items.map(i => i.id)).toEqual(['setup', 'details'])
  })

  it('returns an empty array without headings', () => {
    expect(tocItems([])).toEqual([])
    expect(tocItems(undefined)).toEqual([])
  })
})
