import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import matter from 'gray-matter'
import { renderMarkdown } from './markdown.js'

async function listMarkdown (dir, acc = []) {
  const entries = await readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) await listMarkdown(full, acc)
    else if (/\.md$/i.test(entry.name)) acc.push(full)
  }
  return acc
}

export async function readContentDir (dir) {
  const files = (await listMarkdown(dir)).sort()
  const pages = []
  for (const file of files) {
    const raw = await readFile(file, 'utf8')
    const { data, content } = matter(raw)
    const rel = path.relative(dir, file).split(path.sep).join('/').replace(/\.md$/i, '')
    const { headings } = renderMarkdown(content)
    const h1 = headings.find(h => h.level === 1)
    const info = await stat(file)
    pages.push({
      path: rel,
      file,
      title: data.title || (h1 ? h1.text : path.basename(rel)),
      description: data.description || '',
      source: content,
      headings,
      updatedAt: info.mtime.toISOString()
    })
  }
  return pages.sort((a, b) => a.path.localeCompare(b.path))
}

export function buildManifest (pages) {
  return {
    generatedAt: new Date().toISOString(),
    pages: pages.map(p => ({
      path: p.path,
      title: p.title,
      description: p.description,
      headings: p.headings,
      updatedAt: p.updatedAt
    }))
  }
}
