export function encodeBase64 (text) {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary)
}

export function decodeBase64 (b64) {
  const binary = atob(String(b64).replace(/\s/g, ''))
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

const API = 'https://api.github.com'

export function createGitHubClient ({ owner, repo, branch = 'main', token = '', contentDir = 'content', fetchImpl = fetch }) {
  const base = `${API}/repos/${owner}/${repo}`
  const prefix = String(contentDir || 'content').replace(/^\/+|\/+$/g, '')
  const repoPath = (p) => {
    const clean = String(p).replace(/^\/+/, '')
    const full = prefix && clean.startsWith(`${prefix}/`) ? clean : `${prefix}/${clean}`
    return /\.md$/i.test(full) ? full : `${full}.md`
  }

  function headers () {
    const h = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    }
    if (token) h.Authorization = `token ${token}`
    return h
  }

  async function request (url, init = {}) {
    const res = await fetchImpl(url, { ...init, headers: { ...headers(), ...(init.headers || {}) } })
    if (res.status === 401 || res.status === 403) throw new Error('GitHub token invalid or expired')
    if (res.status === 409 || res.status === 422) throw new Error('Page was changed on GitHub; reload and retry')
    return res
  }

  async function getFile (filePath) {
    const res = await request(`${base}/contents/${repoPath(filePath)}?ref=${encodeURIComponent(branch)}`)
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`GitHub API error ${res.status}`)
    const data = await res.json()
    return { content: decodeBase64(data.content), sha: data.sha }
  }

  async function commitFile (filePath, content, message, sha) {
    const body = { message, content: encodeBase64(content), branch }
    if (sha) body.sha = sha
    const res = await request(`${base}/contents/${repoPath(filePath)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
    if (!res.ok) throw new Error(`GitHub API error ${res.status}`)
    const data = await res.json()
    return { commitSha: data.commit?.sha, sha: data.content?.sha, htmlUrl: data.content?.html_url }
  }

  async function deleteFile (filePath, message, sha) {
    const res = await request(`${base}/contents/${repoPath(filePath)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, sha, branch })
    })
    if (!res.ok) throw new Error(`GitHub API error ${res.status}`)
  }

  async function listCommits (filePath, limit = 20) {
    const res = await request(`${base}/commits?path=${encodeURIComponent(repoPath(filePath))}&sha=${encodeURIComponent(branch)}&per_page=${limit}`)
    if (!res.ok) throw new Error(`GitHub API error ${res.status}`)
    const data = await res.json()
    return data.map(c => ({
      sha: c.sha,
      message: c.commit?.message || '',
      author: c.commit?.author?.name || c.author?.login || 'unknown',
      date: c.commit?.author?.date || ''
    }))
  }

  async function getFileAt (filePath, ref) {
    const res = await request(`${base}/contents/${repoPath(filePath)}?ref=${encodeURIComponent(ref)}`)
    if (!res.ok) throw new Error(`GitHub API error ${res.status}`)
    const data = await res.json()
    return decodeBase64(data.content)
  }

  return { getFile, commitFile, deleteFile, listCommits, getFileAt }
}
