const ROUTE_PREFIX = { page: '', edit: 'e/', history: 'h/', source: 's/' }

export function normalizeBase (base) {
  if (!base || base === '/') return '/'
  let b = base.startsWith('/') ? base : `/${base}`
  if (!b.endsWith('/')) b += '/'
  return b
}

function stripBase (pathname, base) {
  const b = normalizeBase(base)
  if (b !== '/' && pathname.startsWith(b)) return pathname.slice(b.length)
  if (pathname === b) return ''
  return pathname.replace(/^\/+/, '')
}

export function parseRoute (pathname, base = '/') {
  let rel = stripBase(pathname || '/', base)
  rel = rel.split(/[?#]/)[0].replace(/^\/+|\/+$/g, '')
  try { rel = decodeURIComponent(rel) } catch { /* keep raw */ }
  const [head, ...rest] = rel.split('/')
  const type = { e: 'edit', h: 'history', s: 'source' }[head]
  if (type) {
    const path = rest.join('/')
    return { type, path: path || 'home' }
  }
  return { type: 'page', path: rel || 'home' }
}

export function hrefFor (type, pagePath, base = '/') {
  const prefix = ROUTE_PREFIX[type] ?? ''
  const encoded = String(pagePath || 'home')
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .map(encodeURIComponent)
    .join('/')
  return `${normalizeBase(base)}${prefix}${encoded}`
}

export function pageDataUrl (pagePath) {
  return `data/pages/${String(pagePath).replace(/^\/+/, '')}.md`
}
