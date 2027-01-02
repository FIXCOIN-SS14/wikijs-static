import { describe, it, expect } from 'vitest'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { parseRepoSlug, normalizeBase, resolveSite } from '../lib/config.js'

async function tempDir (files = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'wikijs-config-'))
  for (const [name, content] of Object.entries(files)) {
    await writeFile(path.join(dir, name), content)
  }
  return dir
}

describe('parseRepoSlug', () => {
  it('reads owner/repo in every common form', () => {
    expect(parseRepoSlug('octocat/docs')).toEqual({ owner: 'octocat', repo: 'docs' })
    expect(parseRepoSlug('https://github.com/octocat/docs')).toEqual({ owner: 'octocat', repo: 'docs' })
    expect(parseRepoSlug('https://github.com/octocat/docs.git')).toEqual({ owner: 'octocat', repo: 'docs' })
    expect(parseRepoSlug('git@github.com:octocat/docs.git')).toEqual({ owner: 'octocat', repo: 'docs' })
  })

  it('reads a branch suffix', () => {
    expect(parseRepoSlug('octocat/docs@dev')).toEqual({ owner: 'octocat', repo: 'docs', branch: 'dev' })
  })

  it('rejects values that are not repositories', () => {
    expect(parseRepoSlug('')).toBeNull()
    expect(parseRepoSlug('docs')).toBeNull()
    expect(parseRepoSlug('hello world / x')).toBeNull()
  })
})

describe('normalizeBase', () => {
  it('always returns a leading and trailing slash', () => {
    expect(normalizeBase('repo')).toBe('/repo/')
    expect(normalizeBase('/repo')).toBe('/repo/')
    expect(normalizeBase('/')).toBe('/')
    expect(normalizeBase('auto')).toBe('/')
    expect(normalizeBase('')).toBe('/')
  })
})

describe('resolveSite', () => {
  it('derives a project base path from CI environment', async () => {
    const dir = await tempDir()
    try {
      const site = await resolveSite(dir, { env: { GITHUB_REPOSITORY: 'acme/handbook', GITHUB_REF_NAME: 'main' } })
      expect(site.repoSlug).toBe('acme/handbook')
      expect(site.base).toBe('/handbook/')
      expect(site.branch).toBe('main')
      expect(site.contentDir).toBe(path.join(dir, 'content'))
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('serves user pages from the domain root', async () => {
    const dir = await tempDir()
    try {
      const site = await resolveSite(dir, { env: { GITHUB_REPOSITORY: 'acme/acme.github.io' } })
      expect(site.base).toBe('/')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('reads wiki.config.json and lets overrides win', async () => {
    const dir = await tempDir({
      'wiki.config.json': JSON.stringify({ title: 'Handbook', content: 'docs', base: '/c/', repo: 'acme/docs', branch: 'dev' })
    })
    try {
      const site = await resolveSite(dir, { env: {} })
      expect(site.title).toBe('Handbook')
      expect(site.base).toBe('/c/')
      expect(site.branch).toBe('dev')
      expect(site.contentRel).toBe('docs')

      const overridden = await resolveSite(dir, { env: {}, overrides: { base: '/other/', branch: 'main', out: 'out' } })
      expect(overridden.base).toBe('/other/')
      expect(overridden.branch).toBe('main')
      expect(overridden.outDir).toBe(path.join(dir, 'out'))
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('treats a missing config as an empty one', async () => {
    const dir = await tempDir()
    try {
      const site = await resolveSite(dir, { env: {} })
      expect(site.base).toBe('/')
      expect(site.editable).toBe(false)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
