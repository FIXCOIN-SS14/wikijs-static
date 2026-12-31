import { describe, it, expect } from 'vitest'
import { buildTree } from '../lib/tree.js'

const pages = [
  { path: 'guide/install', title: 'Installation' },
  { path: 'guide/setup', title: 'Setup' },
  { path: 'home', title: 'Welcome' }
]

describe('buildTree', () => {
  it('groups nested pages into folders', () => {
    const tree = buildTree(pages)
    const guide = tree.find(n => n.type === 'folder' && n.name === 'guide')
    expect(guide.children.map(c => c.path)).toEqual(['guide/install', 'guide/setup'])
    expect(guide.children[0].type).toBe('page')
  })

  it('keeps top-level pages as page nodes', () => {
    const tree = buildTree(pages)
    const home = tree.find(n => n.path === 'home')
    expect(home).toMatchObject({ type: 'page', name: 'Welcome' })
  })

  it('sorts folders and pages as given by the manifest order', () => {
    const tree = buildTree(pages)
    expect(tree.map(n => n.name)).toEqual(['guide', 'Welcome'])
  })

  it('nests deeper levels', () => {
    const deep = [{ path: 'a/b/c', title: 'C' }, { path: 'a/d', title: 'D' }]
    const tree = buildTree(deep)
    expect(tree[0].children[0].name).toBe('b')
    expect(tree[0].children[0].children[0].path).toBe('a/b/c')
  })

  it('returns an empty array for no pages', () => {
    expect(buildTree([])).toEqual([])
  })
})
