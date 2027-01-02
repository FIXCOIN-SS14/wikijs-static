import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
}

async function fileAt (root, urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0].split('#')[0])
  const target = path.resolve(root, `.${clean}`)
  if (!target.startsWith(root)) return null
  try {
    const info = await stat(target)
    if (info.isDirectory()) {
      const index = path.join(target, 'index.html')
      return (await stat(index).catch(() => null)) ? index : null
    }
    return info.isFile() ? target : null
  } catch {
    return null
  }
}

/** Starts a static server for a built site, with SPA fallback to 404.html. */
export async function serveSite ({ dir, port = 8080, host = '127.0.0.1', log = console.log }) {
  const root = path.resolve(dir)
  const fallbackHtml = path.join(root, '404.html')

  const server = createServer(async (req, res) => {
    try {
      const found = await fileAt(root, req.url || '/')
      if (found) {
        const body = await readFile(found)
        res.writeHead(200, {
          'Content-Type': TYPES[path.extname(found).toLowerCase()] || 'application/octet-stream',
          'Cache-Control': 'no-cache'
        })
        res.end(body)
        return
      }
      const body = await readFile(fallbackHtml).catch(() => null)
      if (body) {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' })
        res.end(body)
        return
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Not found')
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end(String(err.message || err))
    }
  })

  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, host, resolve)
  })
  log(`serving ${path.relative(process.cwd(), root) || root} on http://${host}:${port}/`)
  return server
}
