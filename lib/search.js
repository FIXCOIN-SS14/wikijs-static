import MiniSearch from 'minisearch'
import { plainText } from './markdown.js'

const OPTIONS = {
  fields: ['title', 'description', 'text'],
  storeFields: ['path', 'title', 'description'],
  searchOptions: {
    boost: { title: 3, description: 2 },
    fuzzy: 0.2,
    prefix: true
  }
}

export function buildSearchJson (pages) {
  const engine = new MiniSearch(OPTIONS)
  engine.addAll(pages.map(p => ({
    id: p.path,
    path: p.path,
    title: p.title,
    description: p.description,
    text: plainText(p.source)
  })))
  return JSON.stringify(engine.toJSON())
}

export function createSearch (json) {
  return MiniSearch.loadJSON(json, OPTIONS)
}

export function searchPages (engine, query, { limit = 20 } = {}) {
  if (!query || !query.trim()) return []
  return engine.search(query)
    .slice(0, limit)
    .map(r => ({ path: r.path, title: r.title, description: r.description, score: r.score }))
}
