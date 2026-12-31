import MarkdownIt from 'markdown-it'
import Prism from 'prismjs'
import 'prismjs/components/prism-json.js'
import 'prismjs/components/prism-bash.js'
import 'prismjs/components/prism-css.js'
import 'prismjs/components/prism-markup.js'
import 'prismjs/components/prism-typescript.js'
import 'prismjs/components/prism-python.js'
import 'prismjs/components/prism-yaml.js'

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function slugify (text, used) {
  const base = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
  let slug = base || 'section'
  let n = 0
  while (used.has(slug)) {
    n += 1
    slug = `${base || 'section'}-${n}`
  }
  used.add(slug)
  return slug
}

function tokenText (inlineToken) {
  if (!inlineToken || !inlineToken.children) return ''
  return inlineToken.children.map(t => (t.type === 'text' || t.type === 'code_inline' ? t.content : '')).join('').trim()
}

// Minimal GFM task-list support without an extra dependency.
function taskLists (md) {
  md.core.ruler.after('inline', 'task-lists', (state) => {
    const tokens = state.tokens
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type !== 'inline' || tokens[i].children.length === 0) continue
      // Only inside a list item: walk back to the nearest list context.
      let inList = false
      for (let j = i - 1; j >= 0; j--) {
        if (tokens[j].type === 'list_item_open') { inList = true; break }
        if (tokens[j].type === 'bullet_list_close' || tokens[j].type === 'ordered_list_close') break
      }
      if (!inList) continue
      const first = tokens[i].children[0]
      if (first.type !== 'text') continue
      const m = /^\[([ xX])\]\s+/.exec(first.content)
      if (!m) continue
      first.content = first.content.slice(m[0].length)
      const checkbox = new state.Token('html_inline', '', 0)
      checkbox.content = `<input type="checkbox" disabled${m[1].toLowerCase() === 'x' ? ' checked' : ''}> `
      tokens[i].children.unshift(checkbox)
    }
  })
}

const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: false,
  highlight (str, lang) {
    let body = escapeHtml(str)
    let cls = ''
    if (lang && Prism.languages[lang]) {
      body = Prism.highlight(str, Prism.languages[lang], lang)
      cls = ` class="language-${lang}"`
    }
    const preClass = lang ? `prismjs language-${lang}` : 'prismjs'
    return `<pre class="${preClass}"><code${cls}>${body}</code></pre>`
  }
})

taskLists(md)

const defaultLinkOpen = md.renderer.rules.link_open || function (tokens, idx, options, env, self) {
  return self.renderToken(tokens, idx, options)
}

md.renderer.rules.link_open = function (tokens, idx, options, env, self) {
  const href = tokens[idx].attrGet('href') || ''
  if (/^https?:\/\//i.test(href)) {
    tokens[idx].attrSet('target', '_blank')
    tokens[idx].attrSet('rel', 'noopener')
  }
  return defaultLinkOpen(tokens, idx, options, env, self)
}

md.renderer.rules.heading_open = function (tokens, idx, options, env, self) {
  const token = tokens[idx]
  const text = tokenText(tokens[idx + 1])
  const id = slugify(text, env.slugCounts)
  token.attrSet('id', id)
  env.headings.push({ level: Number(token.tag.slice(1)), text, id })
  return self.renderToken(tokens, idx, options)
}

export function renderMarkdown (source) {
  const env = { headings: [], slugCounts: new Set() }
  const html = md.render(source, env)
  return { html, headings: env.headings }
}

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'"
}

export function plainText (source) {
  return renderMarkdown(source).html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#?\w+);/g, (m, name) => ENTITIES[name] ?? ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export { slugify }
