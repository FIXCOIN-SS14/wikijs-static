import { describe, it, expect, beforeAll } from 'vitest'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { readContentDir, buildManifest } from '../lib/content.js'

let dir

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'wikijs-content-'))
  await mkdir(path.join(dir, 'guide'), { recursive: true })
  await writeFile(path.join(dir, 'home.md'), '# Welcome\n\nSome **body** text.\n')
  await writeFile(path.join(dir, 'guide', 'install.md'), '---\ntitle: Installation\ndescription: How to install\n---\n\n## Steps\n\nBody\n')
  return async () => rm(dir, { recursive: true, force: true })
})

describe('readContentDir', () => {
  it('maps nested files to paths without extension', async () => {
    const pages = await readContentDir(dir)
    const paths = pages.map(p => p.path)
    expect(paths).toContain('guide/install')
    expect(paths).toContain('home')
  })

  it('uses frontmatter title and description', async () => {
    const pages = await readContentDir(dir)
    const page = pages.find(p => p.path === 'guide/install')
    expect(page.title).toBe('Installation')
    expect(page.description).toBe('How to install')
  })

  it('falls back to the first h1 for the title', async () => {
    const pages = await readContentDir(dir)
    const page = pages.find(p => p.path === 'home')
    expect(page.title).toBe('Welcome')
  })

  it('collects headings and an ISO updatedAt', async () => {
    const pages = await readContentDir(dir)
    const page = pages.find(p => p.path === 'guide/install')
    expect(page.headings.map(h => h.text)).toContain('Steps')
    expect(new Date(page.updatedAt).toISOString()).toBe(page.updatedAt)
  })
})

describe('buildManifest', () => {
  it('omits sources and sorts pages by path', async () => {
    const pages = await readContentDir(dir)
    const manifest = buildManifest(pages)
    expect(manifest.pages.map(p => p.path)).toEqual(['guide/install', 'home'])
    expect(manifest.pages[0].source).toBeUndefined()
    expect(typeof manifest.generatedAt).toBe('string')
  })
})
