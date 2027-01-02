import { mkdir, writeFile, access } from 'node:fs/promises'
import path from 'node:path'
import { parseRepoSlug } from './config.js'

const API = 'https://api.github.com'
const EXCLUDED_DIRS = /(^|\/)(node_modules|\.git|\.github|dist|build|vendor|site|\.venv|venv|__pycache__|\.cache)(\/|$)/i
const MARKDOWN = /\.(md|markdown)$/i
const ASSET = /\.(png|jpe?g|gif|svg|webp|avif|ico|pdf)$/i
export const ASSET_SIZE_LIMIT = 8 * 1024 * 1024

async function exists (file) {
  try { await access(file); return true } catch { return false }
}

async function mapLimit (items, limit, worker) {
  const results = new Array(items.length)
  let next = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = next++
      if (index >= items.length) return
      results[index] = await worker(items[index], index)
    }
  })
  await Promise.all(runners)
  return results
}

function encodePath (value) {
  return String(value).split('/').map(encodeURIComponent).join('/')
}

/** "owner/repo", "owner/repo@dev", "https://github.com/owner/repo" → { owner, repo, branch? } */
export function parseSource (source) {
  const slug = parseRepoSlug(source)
  if (!slug) throw new Error(`Cannot read a repository from "${source}". Use owner/repo, e.g. octocat/docs.`)
  return slug
}

/** Import markdown (and images) from a GitHub repository into a content directory. */
export async function importFromGitHub ({
  source,
  subpath = '',
  branch,
  dest,
  token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '',
  assets = true,
  force = false,
  concurrency = 8,
  fetchImpl = fetch,
  log = () => {}
}) {
  if (!dest) throw new Error('importFromGitHub needs a destination directory')
  const { owner, repo, branch: sourceBranch } = parseSource(source)
  const auth = token ? { Authorization: `Bearer ${token}` } : {}
  const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'wikijs-static', ...auth }

  async function apiJson (url) {
    const res = await fetchImpl(url, { headers })
    if (res.status === 401) throw new Error('GitHub rejected the token (401). Check GITHUB_TOKEN.')
    if (res.status === 404) throw new Error(`Not found: ${url.replace(API, '')}. Is the repository public, or is a token set?`)
    if (res.status === 403 && res.headers?.get?.('x-ratelimit-remaining') === '0') {
      throw new Error('GitHub API rate limit reached. Set GITHUB_TOKEN and retry.')
    }
    if (!res.ok) throw new Error(`GitHub API error ${res.status} for ${url.replace(API, '')}`)
    return res.json()
  }

  const meta = await apiJson(`${API}/repos/${owner}/${repo}`)
  const ref = branch || sourceBranch || meta.default_branch || 'main'

  const tree = await apiJson(`${API}/repos/${owner}/${repo}/git/trees/${encodeURIComponent(ref)}?recursive=1`)
  if (tree.truncated) log('warning: GitHub truncated the file tree; a very large repository may be imported partially')

  const prefix = String(subpath).replace(/^\/+|\/+$/g, '')
  const under = (p) => !prefix || p === prefix || p.startsWith(`${prefix}/`)

  const markdown = []
  const assetFiles = []
  for (const entry of tree.tree || []) {
    if (entry.type !== 'blob') continue
    const p = entry.path
    if (EXCLUDED_DIRS.test(p) || !under(p)) continue
    if (prefix && p === prefix) continue
    if (MARKDOWN.test(p)) markdown.push(p)
    else if (assets && ASSET.test(p)) assetFiles.push(p)
  }

  if (markdown.length === 0) {
    const where = prefix ? `"${prefix}" in ` : ''
    throw new Error(`No markdown files found in ${where}${owner}/${repo}@${ref}`)
  }

  const strip = (p) => (prefix ? p.slice(prefix.length + 1) : p)
  const pageName = (p) => {
    let name = strip(p).replace(MARKDOWN, '')
    if (/^(readme|index)$/i.test(name)) return 'home'
    if (/\/readme$/i.test(name)) return name.replace(/\/readme$/i, '')
    return name
  }

  async function fetchFile (p, size, asBytes) {
    const read = async (res) => (asBytes ? Buffer.from(await res.arrayBuffer()) : await res.text())
    if (!token) {
      const url = `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(ref)}/${encodePath(p)}`
      const res = await fetchImpl(url, { headers: { 'User-Agent': 'wikijs-static' } })
      if (res.ok) return read(res)
      if (res.status !== 404) throw new Error(`Failed to download ${p} (HTTP ${res.status})`)
    }
    if (size && size > ASSET_SIZE_LIMIT) throw new Error(`${p} is larger than ${Math.round(ASSET_SIZE_LIMIT / 1024 / 1024)} MB`)
    const res = await fetchImpl(`${API}/repos/${owner}/${repo}/contents/${encodePath(p)}?ref=${encodeURIComponent(ref)}`, {
      headers: { ...headers, Accept: 'application/vnd.github.raw' }
    })
    if (!res.ok) throw new Error(`Failed to download ${p} (HTTP ${res.status})`)
    return read(res)
  }

  const fetchText = (p, size) => fetchFile(p, size, false)
  const fetchBytes = (p, size) => fetchFile(p, size, true)

  const sizes = new Map((tree.tree || []).map(entry => [entry.path, entry.size || 0]))

  const imported = []
  const unchanged = []
  await mapLimit(markdown, concurrency, async (p) => {
    const name = pageName(p)
    const target = path.join(dest, `${name}.md`)
    if (!force && await exists(target)) { unchanged.push(name); return }
    const text = await fetchText(p, sizes.get(p))
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, text.endsWith('\n') ? text : `${text}\n`)
    imported.push(name)
  })

  const copiedAssets = []
  await mapLimit(assetFiles, concurrency, async (p) => {
    const rel = strip(p)
    const target = path.join(dest, rel)
    if (!force && await exists(target)) return
    if ((sizes.get(p) || 0) > ASSET_SIZE_LIMIT) {
      log(`skipped ${rel}: larger than ${Math.round(ASSET_SIZE_LIMIT / 1024 / 1024)} MB`)
      return
    }
    const bytes = await fetchBytes(p, sizes.get(p))
    if (bytes.byteLength > ASSET_SIZE_LIMIT) {
      log(`skipped ${rel}: larger than ${Math.round(ASSET_SIZE_LIMIT / 1024 / 1024)} MB`)
      return
    }
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, bytes)
    copiedAssets.push(rel)
  })

  return {
    owner,
    repo,
    ref,
    dest,
    imported: imported.sort(),
    unchanged: unchanged.sort(),
    assets: copiedAssets.sort()
  }
}
