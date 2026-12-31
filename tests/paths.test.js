import { describe, it, expect } from 'vitest'
import { normalizeBase, parseRoute, hrefFor, pageDataUrl } from '../lib/paths.js'

describe('normalizeBase', () => {
  it('normalizes empty, root and repo bases', () => {
    expect(normalizeBase('')).toBe('/')
    expect(normalizeBase('/')).toBe('/')
    expect(normalizeBase('/repo')).toBe('/repo/')
    expect(normalizeBase('/repo/')).toBe('/repo/')
  })
})

describe('parseRoute', () => {
  it('defaults to home at the site root', () => {
    expect(parseRoute('/repo/', '/repo/')).toEqual({ type: 'page', path: 'home' })
  })

  it('parses nested page paths under a repo base', () => {
    expect(parseRoute('/repo/guide/install', '/repo/'))
      .toEqual({ type: 'page', path: 'guide/install' })
    expect(parseRoute('/repo/guide/install/', '/repo/'))
      .toEqual({ type: 'page', path: 'guide/install' })
  })

  it('parses edit, history and source routes', () => {
    expect(parseRoute('/repo/e/guide/install', '/repo/'))
      .toEqual({ type: 'edit', path: 'guide/install' })
    expect(parseRoute('/repo/h/home', '/repo/'))
      .toEqual({ type: 'history', path: 'home' })
    expect(parseRoute('/repo/s/home', '/repo/'))
      .toEqual({ type: 'source', path: 'home' })
  })

  it('works at the domain root too', () => {
    expect(parseRoute('/', '/')).toEqual({ type: 'page', path: 'home' })
    expect(parseRoute('/guide/install', '/')).toEqual({ type: 'page', path: 'guide/install' })
  })

  it('decodes percent-encoded segments', () => {
    expect(parseRoute('/repo/my%20page', '/repo/'))
      .toEqual({ type: 'page', path: 'my page' })
  })
})

describe('hrefFor', () => {
  it('builds base-aware hrefs', () => {
    expect(hrefFor('page', 'guide/install', '/repo/')).toBe('/repo/guide/install')
    expect(hrefFor('edit', 'guide/install', '/repo/')).toBe('/repo/e/guide/install')
    expect(hrefFor('history', 'home', '/')).toBe('/h/home')
    expect(hrefFor('source', 'home', '/repo')).toBe('/repo/s/home')
  })

  it('encodes spaces but keeps slashes', () => {
    expect(hrefFor('page', 'my page/sub', '/')).toBe('/my%20page/sub')
  })
})

describe('pageDataUrl', () => {
  it('points at the static copy of a page', () => {
    expect(pageDataUrl('guide/install')).toBe('data/pages/guide/install.md')
  })
})
