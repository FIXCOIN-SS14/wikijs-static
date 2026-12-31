import { describe, it, expect } from 'vitest'
import { wrapSelection, prefixLines } from '../lib/editor-actions.js'

describe('wrapSelection', () => {
  it('wraps the selection and keeps it selected', () => {
    const out = wrapSelection('hello world', 0, 5, '**', '**')
    expect(out.text).toBe('**hello** world')
    expect(out.selStart).toBe(2)
    expect(out.selEnd).toBe(7)
  })

  it('inserts the markers at the cursor when nothing is selected', () => {
    const out = wrapSelection('abc', 1, 1, '`', '`')
    expect(out.text).toBe('a``bc')
    expect(out.selStart).toBe(2)
    expect(out.selEnd).toBe(2)
  })
})

describe('prefixLines', () => {
  it('prefixes every line touched by the selection', () => {
    const text = 'one\ntwo\nthree'
    const out = prefixLines(text, 0, 7, '- ')
    expect(out.text).toBe('- one\n- two\nthree')
  })

  it('keeps selection over the prefixed lines', () => {
    const out = prefixLines('a\nb', 0, 3, '> ')
    expect(out.text).toBe('> a\n> b')
    expect(out.selStart).toBe(0)
    expect(out.selEnd).toBe(7)
  })
})
