import { describe, it, expect, beforeAll } from 'vitest'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { readContentDir } from '../lib/content.js'
import { buildSearchJson, createSearch, searchPages } from '../lib/search.js'

let pages

beforeAll(async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'wikijs-search-'))
  await mkdir(path.join(dir, 'guide'), { recursive: true })
  await writeFile(path.join(dir, 'home.md'), '# Welcome\n\nGeneral introduction.\n')
  await writeFile(path.join(dir, 'guide', 'install.md'), '# Install\n\nRun the installer and configure the database.\n')
  pages = await readContentDir(dir)
  return async () => rm(dir, { recursive: true, force: true })
})

describe('search', () => {
  it('finds pages by title', () => {
    const engine = createSearch(buildSearchJson(pages))
    const results = searchPages(engine, 'install')
    expect(results[0].path).toBe('guide/install')
  })

  it('finds pages by body text', () => {
    const engine = createSearch(buildSearchJson(pages))
    const results = searchPages(engine, 'database')
    expect(results.map(r => r.path)).toContain('guide/install')
  })

  it('returns stored fields for the results UI', () => {
    const engine = createSearch(buildSearchJson(pages))
    const [first] = searchPages(engine, 'welcome')
    expect(first.title).toBe('Welcome')
    expect(first.description).toBeDefined()
  })

  it('returns an empty array for empty or unknown queries', () => {
    const engine = createSearch(buildSearchJson(pages))
    expect(searchPages(engine, '')).toEqual([])
    expect(searchPages(engine, 'zzzzz')).toEqual([])
  })
})
