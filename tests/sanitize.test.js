// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { sanitizeHtml } from '../lib/sanitize.js'

describe('sanitizeHtml', () => {
  it('removes scripts', () => {
    expect(sanitizeHtml('<p>ok</p><script>alert(1)</script>')).not.toContain('<script')
  })

  it('keeps headings, ids and code classes', () => {
    const out = sanitizeHtml('<h2 id="x">X</h2><pre class="prismjs"><code class="language-js">a</code></pre>')
    expect(out).toContain('<h2 id="x">')
    expect(out).toContain('class="prismjs"')
  })
})
