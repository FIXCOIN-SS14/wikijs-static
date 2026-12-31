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
    }
  }
  return doc.body.innerHTML
}
