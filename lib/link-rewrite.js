const MARKDOWN_LINK = /\.(md|markdown)(\?|#|$)/i
const EXTERNAL = /^[a-z][a-z0-9+.-]*:/i

function encodePath (value) {
  return String(value).split('/').map(encodeURIComponent).join('/')
}

function decodePath (value) {
  try { return decodeURIComponent(value) } catch { return value }
}

// "guide/setup.md#install" from page "guide/install" → "guide/setup#install".
// Returns null when the href is not a markdown link; "" means the home page.
export function markdownHrefToRoute (href, pagePath = 'home') {
  if (!MARKDOWN_LINK.test(href)) return null
  if (EXTERNAL.test(href) || href.startsWith('//')) return null
  const from = `https://wiki.local/${pagePath && pagePath !== 'home' ? pagePath : ''}`
  let url
  try { url = new URL(href, from) } catch { return null }
  if (!MARKDOWN_LINK.test(url.pathname)) return null
  let route = decodePath(url.pathname).replace(/^\/+/, '').replace(/\.(md|markdown)$/i, '')
  if (/\/readme$/i.test(route)) route = route.replace(/\/readme$/i, '')
  else if (/^readme$/i.test(route)) route = ''
  return `${encodePath(route)}${url.search}${url.hash}`
}

export function rewriteLinks (html, { base = '/', pagePath = 'home' } = {}) {
  if (typeof DOMParser === 'undefined') return html
  const b = base.endsWith('/') ? base : `${base}/`
  const pageUrl = pagePath && pagePath !== 'home' ? `${b}${pagePath}` : b
  const doc = new DOMParser().parseFromString(html, 'text/html')
  for (const anchor of doc.querySelectorAll('a[href]')) {
    const href = anchor.getAttribute('href')
    if (href.startsWith('#')) anchor.setAttribute('href', `${pageUrl}${href}`)
    else if (href.startsWith('/') && !href.startsWith(b)) {
      anchor.setAttribute('href', `${b.replace(/\/$/, '')}${href}`)
    } else {
      const route = markdownHrefToRoute(href, pagePath)
      if (route !== null) anchor.setAttribute('href', `${b}${route}`)
    }
  }
  return doc.body.innerHTML
}
