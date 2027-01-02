import { createGitHubClient } from '../../lib/github.js'

export const TOKEN_KEY = 'wikijs-static:token'

export function getToken () {
  try { return localStorage.getItem(TOKEN_KEY) || '' } catch { return '' }
}

export function setToken (token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch { /* storage may be blocked */ }
}

export function hasRepo (site) {
  return Boolean(site && site.owner && site.repo)
}

export function clientFor (site) {
  return createGitHubClient({
    owner: site.owner,
    repo: site.repo,
    branch: site.branch,
    token: getToken(),
    contentDir: site.content || 'content'
  })
}

export function ensureToken () {
  const existing = getToken()
  if (existing) return existing
  const entered = window.prompt('GitHub personal access token with Contents read/write for this repository:')
  if (!entered) return ''
  const token = entered.trim()
  if (token) setToken(token)
  return token
}
