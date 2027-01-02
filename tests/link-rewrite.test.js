// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { rewriteLinks, markdownHrefToRoute } from '../lib/link-rewrite.js'

const base = '/wikijs-static/'

describe('rewriteLinks', () => {
  it('prefixes root-relative links with the site base', () => {
    const out = rewriteLinks('<a href="/guide/install">x</a>', { base, pagePath: 'home' })
    expect(out).toContain('href="/wikijs-static/guide/install"')
  })

  it('leaves links that already include the base alone', () => {
    const out = rewriteLinks('<a href="/wikijs-static/guide/install">x</a>', { base, pagePath: 'home' })
    expect(out).toContain('href="/wikijs-static/guide/install"')
  })

  it('makes fragment links point at the current page', () => {
    const out = rewriteLinks('<a href="#setup">x</a>', { base, pagePath: 'guide/install' })
    expect(out).toContain('href="/wikijs-static/guide/install#setup"')
  })

  it('uses the base itself for fragments on the home page', () => {
    const out = rewriteLinks('<a href="#top">x</a>', { base, pagePath: 'home' })
    expect(out).toContain('href="/wikijs-static/#top"')
  })

  it('keeps external, relative and mailto links unchanged', () => {
    const html = '<a href="https://a.b">a</a><a href="guide/x">b</a><a href="mailto:x@y.z">c</a>'
    const out = rewriteLinks(html, { base, pagePath: 'home' })
    expect(out).toContain('href="https://a.b"')
    expect(out).toContain('href="guide/x"')
    expect(out).toContain('href="mailto:x@y.z"')
  })

  it('keeps root-relative links at the domain root but still fixes fragments', () => {
    const out = rewriteLinks('<a href="/guide/x">x</a><a href="#s">y</a>', { base: '/', pagePath: 'guide/install' })
    expect(out).toContain('href="/guide/x"')
    expect(out).toContain('href="/guide/install#s"')
  })

  it('turns relative markdown links into routes', () => {
    const html = '<a href="setup.md">a</a><a href="../home.md#top">b</a><a href="README.md">c</a>'
    const out = rewriteLinks(html, { base: '/w/', pagePath: 'guide/install' })
    expect(out).toContain('href="/w/guide/setup"')
    expect(out).toContain('href="/w/home#top"')
    expect(out).toContain('href="/w/guide"')
  })

  it('maps a root README link to the home page', () => {
    const out = rewriteLinks('<a href="README.md">home</a>', { base: '/', pagePath: 'home' })
    expect(out).toContain('href="/"')
  })
})

describe('markdownHrefToRoute', () => {
  it('resolves against the current page directory', () => {
    expect(markdownHrefToRoute('setup.md', 'guide/install')).toBe('guide/setup')
    expect(markdownHrefToRoute('guide/install.markdown', 'home')).toBe('guide/install')
    expect(markdownHrefToRoute('./x/y.md?q=1#z', 'a/b')).toBe('a/x/y?q=1#z')
  })

  it('ignores external and non-markdown links', () => {
    expect(markdownHrefToRoute('https://x.y/a.md', 'home')).toBeNull()
    expect(markdownHrefToRoute('guide/x', 'home')).toBeNull()
    expect(markdownHrefToRoute('#anchor', 'home')).toBeNull()
  })
})
