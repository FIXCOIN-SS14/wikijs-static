import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)

export const CONFIG_FILENAME = 'wiki.config.json'

export async function readConfig (root = process.cwd()) {
  const file = path.join(root, CONFIG_FILENAME)
  let raw
  try {
    raw = await readFile(file, 'utf8')
  } catch (err) {
    if (err.code === 'ENOENT') return {}
    throw err
  }
  try {
    return JSON.parse(raw)
  } catch (err) {
    throw new Error(`${CONFIG_FILENAME} is not valid JSON: ${err.message}`)
  }
}

export function normalizeBase (base) {
  if (!base || base === '/' || base === 'auto') return '/'
  let value = String(base).trim()
  if (!value.startsWith('/')) value = `/${value}`
  if (!value.endsWith('/')) value += '/'
  return value
}

// Accepts "owner/repo", "owner/repo@branch", full GitHub URLs and SSH remotes.
export function parseRepoSlug (input) {
  if (!input) return null
  let value = String(input).trim()
  if (!value) return null
  let branch = ''
  const at = value.lastIndexOf('@')
  if (at > 0 && !value.slice(at).includes('/') && !value.slice(at).includes(':')) {
    branch = value.slice(at + 1)
    value = value.slice(0, at)
  }
  value = value
    .replace(/\.git\/?$/, '')
    .replace(/^git@github\.com:/i, '')
    .replace(/^ssh:\/\/git@github\.com\//i, '')
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/^github\.com\//i, '')
    .replace(/^\/+|\/+$/g, '')
  const parts = value.split('/').filter(Boolean)
  if (parts.length < 2) return null
  const [owner, repo] = parts
  if (!/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) return null
  return { owner, repo, ...(branch ? { branch } : {}) }
}

export function repoSlugString (slug) {
  return slug ? `${slug.owner}/${slug.repo}` : ''
}

export async function detectGitRemote (root = process.cwd()) {
  try {
    const { stdout } = await run('git', ['config', '--get', 'remote.origin.url'], { cwd: root })
    return stdout.trim()
  } catch {
    return ''
  }
}

export function humanize (name) {
  return String(name || '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, c => c.toUpperCase()) || 'Wiki'
}

/**
 * Resolve everything the build needs for one site.
 * Precedence: CLI overrides > environment (CI) > wiki.config.json > git remote.
 */
export async function resolveSite (root = process.cwd(), { env = process.env, overrides = {} } = {}) {
  const config = await readConfig(root)
  const remoteUrl = await detectGitRemote(root)

  const configSlug = parseRepoSlug(config.repo)
  const explicitSlug = parseRepoSlug(overrides.repo) || parseRepoSlug(env.GITHUB_REPOSITORY)
  const remoteSlug = parseRepoSlug(remoteUrl)
  const slug = configSlug || explicitSlug || remoteSlug

  const owner = slug?.owner || ''
  const repo = slug?.repo || ''

  const envBranch = env.GITHUB_REF_NAME && !env.GITHUB_REF_NAME.startsWith('refs/') ? env.GITHUB_REF_NAME : ''
  const branch = overrides.branch || config.branch || slug?.branch || envBranch || 'main'

  const userPages = Boolean(owner && repo && repo.toLowerCase() === `${owner}.github.io`.toLowerCase())
  const autoBase = repo && !userPages ? `/${repo}/` : '/'
  const explicitBase = overrides.base ?? env.SITE_BASE ?? (config.base && config.base !== 'auto' ? config.base : '')
  const base = normalizeBase(explicitBase || autoBase)

  const contentDir = path.resolve(root, overrides.content || config.content || 'content')
  const outDir = path.resolve(root, overrides.out || config.out || 'dist')
  const contentRel = path.relative(root, contentDir).split(path.sep).join('/') || '.'

  return {
    root: path.resolve(root),
    config,
    title: overrides.title || config.title || (repo ? humanize(repo) : 'Wiki'),
    description: config.description || '',
    owner,
    repo,
    repoSlug: repoSlugString(slug),
    branch,
    base,
    contentDir,
    contentRel,
    outDir,
    cname: overrides.cname ?? config.cname ?? '',
    editable: overrides.editable ?? (config.editable !== false && Boolean(repo)),
    remoteUrl
  }
}
