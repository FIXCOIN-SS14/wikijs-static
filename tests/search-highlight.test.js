import { describe, it, expect } from 'vitest'
import { matchRanges, highlightParts } from '../lib/search-highlight.js'

describe('matchRanges', () => {
  it('finds case-insensitive occurrences', () => {
    expect(matchRanges('Install the Installer', ['install'])).toEqual([[0, 7], [12, 19]])
  })

  it('merges overlapping and adjacent ranges', () => {
    expect(matchRanges('database', ['data', 'base'])).toEqual([[0, 8]])
    expect(matchRanges('foobar', ['foo', 'bar'])).toEqual([[0, 6]])
  })

  it('ignores empty terms and empty text', () => {
    expect(matchRanges('', ['a'])).toEqual([])
    expect(matchRanges('text', [])).toEqual([])
    expect(matchRanges('text', [''])).toEqual([])
  })

  it('finds multiple distinct terms', () => {
    expect(matchRanges('install database', ['database', 'install'])).toEqual([[0, 7], [8, 16]])
  })
})

describe('highlightParts', () => {
  it('splits text into hit and non-hit parts', () => {
    const parts = highlightParts('Install the installer', ['install'])
    expect(parts).toEqual([
      { text: 'Install', hit: true },
      { text: ' the ', hit: false },
      { text: 'install', hit: true },
      { text: 'er', hit: false }
    ])
  })

  it('returns a single plain part when nothing matches', () => {
    expect(highlightParts('hello', ['zzz'])).toEqual([{ text: 'hello', hit: false }])
  })
})
