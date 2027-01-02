import { describe, it, expect } from 'vitest'
import { mkdtemp, readFile, writeFile, rm, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { importFromGitHub } from '../lib/import-github.js'

function fakeGitHub (files, { defaultBranch = 'main', calls = [] } = {}) {
  return async (url) => {
    calls.push(url)
    if (url === 'https://api.github.com/repos/o/r') {
      return new Response(JSON.stringify({ default_branch: defaultBranch }), { status: 200 })
    }
    if (url.includes('/git/trees/')) {
      const tree = Object.entries(files).map(([p, value]) => ({
        path: p,
        type: 'blob',
        size: Buffer.byteLength(value)
      }))
      return new Response(JSON.stringify({ tree }), { status: 200 })
    }
    const prefix = `https://raw.githubusercontent.com/o/r/${defaultBranch}/`
    if (url.startsWith(prefix)) {
      const p = decodeURIComponent(url.slice(prefix.length))
      if (p in files) return new Response(files[p], { status: 200 })
    }
    return new Response('not found', { status: 404 })
  }
}

const FILES = {
  'README.md': '# Project\n',
  'docs/guide/install.md': '# Install\n',
  'docs/img/logo.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
  '.github/workflows/ci.yml': 'on: push\n',
  'node_modules/pkg/readme.md': '# dep\n',
  'docs/notes.txt': 'plain text\n'
}

async function tempDir () {
  return mkdtemp(path.join(os.tmpdir(), 'wikijs-import-'))
}

describe('importFromGitHub', () => {
  it('imports markdown, maps README to home and skips code folders', async () => {
    const dest = await tempDir()
    try {
      const result = await importFromGitHub({ source: 'o/r', dest, fetchImpl: fakeGitHub(FILES) })
      expect(result.ref).toBe('main')
      expect(result.imported).toEqual(['docs/guide/install', 'home'])
      expect(result.assets).toEqual(['docs/img/logo.svg'])
      expect(await readFile(path.join(dest, 'home.md'), 'utf8')).toBe('# Project\n')
      expect(await readFile(path.join(dest, 'docs/guide/install.md'), 'utf8')).toBe('# Install\n')
      await expect(stat(path.join(dest, 'node_modules'))).rejects.toThrow()
      await expect(stat(path.join(dest, '.github'))).rejects.toThrow()
    } finally {
      await rm(dest, { recursive: true, force: true })
    }
  })

  it('limits the import to a subdirectory and strips its prefix', async () => {
    const dest = await tempDir()
    try {
      const result = await importFromGitHub({ source: 'o/r@dev', subpath: 'docs', dest, fetchImpl: fakeGitHub(FILES, { defaultBranch: 'dev' }) })
      expect(result.imported).toEqual(['guide/install'])
      expect(result.assets).toEqual(['img/logo.svg'])
      await expect(stat(path.join(dest, 'home.md'))).rejects.toThrow()
    } finally {
      await rm(dest, { recursive: true, force: true })
    }
  })

  it('does not overwrite pages unless forced', async () => {
    const dest = await tempDir()
    try {
      await writeFile(path.join(dest, 'home.md'), 'local edit\n')
      const skipped = await importFromGitHub({ source: 'o/r', dest, fetchImpl: fakeGitHub(FILES) })
      expect(skipped.unchanged).toContain('home')
      expect(await readFile(path.join(dest, 'home.md'), 'utf8')).toBe('local edit\n')

      await importFromGitHub({ source: 'o/r', dest, force: true, fetchImpl: fakeGitHub(FILES) })
      expect(await readFile(path.join(dest, 'home.md'), 'utf8')).toBe('# Project\n')
    } finally {
      await rm(dest, { recursive: true, force: true })
    }
  })

  it('can skip assets', async () => {
    const dest = await tempDir()
    try {
      const result = await importFromGitHub({ source: 'o/r', dest, assets: false, fetchImpl: fakeGitHub(FILES) })
      expect(result.assets).toEqual([])
      await expect(stat(path.join(dest, 'docs/img/logo.svg'))).rejects.toThrow()
    } finally {
      await rm(dest, { recursive: true, force: true })
    }
  })

  it('explains when a repository has no markdown', async () => {
    const dest = await tempDir()
    try {
      const files = { 'src/app.js': 'console.log(1)\n' }
      await expect(importFromGitHub({ source: 'o/r', dest, fetchImpl: fakeGitHub(files) }))
        .rejects.toThrow(/No markdown files/)
    } finally {
      await rm(dest, { recursive: true, force: true })
    }
  })

  it('rejects a bad source', async () => {
    await expect(importFromGitHub({ source: 'not-a-repo', dest: os.tmpdir() })).rejects.toThrow(/owner\/repo/)
  })
})
