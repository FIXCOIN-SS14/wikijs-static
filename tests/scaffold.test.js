import { describe, it, expect } from 'vitest'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { scaffoldSite } from '../lib/scaffold.js'

describe('scaffoldSite', () => {
  it('creates a ready-to-push wiki project', async () => {
    const parent = await mkdtemp(path.join(os.tmpdir(), 'wikijs-scaffold-'))
    const target = path.join(parent, 'my-handbook')
    try {
      const result = await scaffoldSite({ target, log: () => {} })
      expect(result.title).toBe('My Handbook')

      const files = await readdir(target)
      expect(files).toContain('.gitignore')
      expect(files).toContain('.github')
      expect(files).toContain('wiki.config.json')
      expect(files).not.toContain('gitignore.txt')

      const pkg = JSON.parse(await readFile(path.join(target, 'package.json'), 'utf8'))
      expect(pkg.name).toBe('my-handbook')
      expect(pkg.scripts.build).toBe('wikijs-static build')
      expect(pkg.devDependencies['wikijs-static']).toMatch(/github:/)

      const config = JSON.parse(await readFile(path.join(target, 'wiki.config.json'), 'utf8'))
      expect(config.title).toBe('My Handbook')
      expect(config.content).toBe('content')

      const workflow = await readFile(path.join(target, '.github/workflows/pages.yml'), 'utf8')
      expect(workflow).toContain('path: dist')

      const home = await readFile(path.join(target, 'content/home.md'), 'utf8')
      expect(home).toContain('# Welcome')
    } finally {
      await rm(parent, { recursive: true, force: true })
    }
  })

  it('refuses to overwrite a non-empty folder without force', async () => {
    const parent = await mkdtemp(path.join(os.tmpdir(), 'wikijs-scaffold-'))
    try {
      await scaffoldSite({ target: parent, log: () => {} })
      await expect(scaffoldSite({ target: parent, log: () => {} })).rejects.toThrow(/not empty/)
    } finally {
      await rm(parent, { recursive: true, force: true })
    }
  })
})
