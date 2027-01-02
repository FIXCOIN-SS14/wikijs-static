import { describe, it, expect } from 'vitest'
import { mkdtemp, mkdir, writeFile, readFile, rm, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { buildSite } from '../lib/build.js'

async function project (files) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'wikijs-build-'))
  for (const [name, content] of Object.entries(files)) {
    const full = path.join(root, name)
    await mkdir(path.dirname(full), { recursive: true })
    await writeFile(full, content)
  }
  return root
}

function baseFiles () {
  return {
    'wiki.config.json': JSON.stringify({ title: 'Handbook', description: 'Docs', content: 'content', out: 'dist' }),
    'content/home.md': '---\ntitle: Start\n---\n\n# Start\n\nGo to [install](guide/install.md).\n',
    'content/guide/install.md': '# Install\n\n## Steps\n\n1. Do it\n',
    'content/guide/shot.png': 'not-really-a-png',
    'content/app.js': '// collides with the shell'
  }
}

describe('buildSite', () => {
  it('produces a GitHub Pages folder', async () => {
    const root = await project(baseFiles())
    try {
      const logs = []
      const { site } = await buildSite({ root, base: '/handbook/', repo: 'acme/handbook', log: line => logs.push(line) })
      const out = site.outDir
      expect(path.basename(out)).toBe('dist')

      const html = await readFile(path.join(out, 'index.html'), 'utf8')
      expect(html).toContain('<base href="/handbook/">')
      expect(html).toContain('<title>Handbook</title>')
      expect(html).toContain('content="acme/handbook"')

      expect(await readFile(path.join(out, '404.html'), 'utf8')).toBe(html)
      expect(await readFile(path.join(out, '.nojekyll'), 'utf8')).toBe('')
      await expect(stat(path.join(out, 'app.js'))).resolves.toBeTruthy()
      await expect(stat(path.join(out, 'css/app.css'))).resolves.toBeTruthy()

      const manifest = JSON.parse(await readFile(path.join(out, 'data/manifest.json'), 'utf8'))
      expect(manifest.pages.map(p => p.path)).toEqual(['guide/install', 'home'])
      expect(manifest.pages.find(p => p.path === 'home').title).toBe('Start')

      const search = JSON.parse(await readFile(path.join(out, 'data/search-index.json'), 'utf8'))
      expect(search.documentCount).toBe(2)

      const siteJson = JSON.parse(await readFile(path.join(out, 'data/site.json'), 'utf8'))
      expect(siteJson.base).toBe('/handbook/')
      expect(siteJson.name).toBe('Handbook')
      expect(siteJson.content).toBe('content')

      expect(await readFile(path.join(out, 'data/pages/guide/install.md'), 'utf8')).toBe('# Install\n\n## Steps\n\n1. Do it\n')
      expect(await readFile(path.join(out, 'guide/shot.png'), 'utf8')).toBe('not-really-a-png')
      expect(await readFile(path.join(out, 'app.js'), 'utf8')).not.toBe('// collides with the shell')
      expect(logs.some(line => line.includes('skipped content/app.js'))).toBe(true)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('writes a CNAME when configured', async () => {
    const root = await project(baseFiles())
    try {
      const { site } = await buildSite({ root, cname: 'wiki.example.com', log: () => {} })
      expect(await readFile(path.join(site.outDir, 'CNAME'), 'utf8')).toBe('wiki.example.com\n')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('replaces an old build instead of merging into it', async () => {
    const root = await project(baseFiles())
    try {
      const first = await buildSite({ root, log: () => {} })
      await writeFile(path.join(first.site.outDir, 'stale.txt'), 'old')
      await rm(path.join(root, 'content/guide/install.md'))
      const { site } = await buildSite({ root, log: () => {} })
      await expect(stat(path.join(site.outDir, 'stale.txt'))).rejects.toThrow()
      await expect(stat(path.join(site.outDir, 'data/pages/guide/install.md'))).rejects.toThrow()
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('fails clearly when the content folder has no pages', async () => {
    const root = await project({ 'wiki.config.json': '{}' })
    try {
      await expect(buildSite({ root, log: () => {} })).rejects.toThrow(/Content folder not found/)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('fails clearly when the content folder is empty', async () => {
    const root = await project({ 'wiki.config.json': '{}', 'content/.keep': '' })
    try {
      await expect(buildSite({ root, log: () => {} })).rejects.toThrow(/No markdown pages/)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})
