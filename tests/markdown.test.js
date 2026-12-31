import { describe, it, expect } from 'vitest'
import { renderMarkdown, plainText } from '../lib/markdown.js'

describe('renderMarkdown', () => {
  it('adds unique ids to headings and lists them', () => {
    const { html, headings } = renderMarkdown('# Hello\n\n## Part\n\n## Part')
    expect(html).toContain('<h1 id="hello">')
    expect(headings.map(h => h.id)).toEqual(['hello', 'part', 'part-1'])
  })

  it('highlights fenced code with a language class', () => {
    const { html } = renderMarkdown('```js\nconst a = 1\n```')
    expect(html).toContain('class="language-js"')
    expect(html).toContain('token keyword')
  })

  it('renders tables and task lists', () => {
    const { html } = renderMarkdown('| a | b |\n|---|---|\n| 1 | 2 |\n\n- [x] done')
    expect(html).toContain('<table>')
    expect(html).toContain('type="checkbox"')
  })

  it('opens external links in a new tab', () => {
    const { html } = renderMarkdown('[x](https://a.b)')
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener"')
  })

  it('keeps internal links untouched', () => {
    const { html } = renderMarkdown('[x](/guide/install)')
    expect(html).not.toContain('target="_blank"')
  })
})

describe('plainText', () => {
  it('strips markup', () => {
    const out = plainText('# Title\n\n**bold** text')
    expect(out).not.toContain('#')
    expect(out).not.toContain('**')
    expect(out).toContain('Title')
    expect(out).toContain('bold text')
  })
})
