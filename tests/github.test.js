import { describe, it, expect } from 'vitest'
import { createGitHubClient, encodeBase64 } from '../lib/github.js'

function response (status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body)
  }
}

function client (fetchImpl, token = 'tok') {
  return createGitHubClient({ owner: 'me', repo: 'wiki', branch: 'main', token, fetchImpl })
}

describe('getFile', () => {
  it('decodes base64 content and keeps the sha', async () => {
    const content = encodeBase64('# Привет')
    const fetchImpl = async () => response(200, { content, sha: 'abc' })
    const file = await client(fetchImpl).getFile('home')
    expect(file).toEqual({ content: '# Привет', sha: 'abc' })
  })

  it('returns null for a missing file', async () => {
    const fetchImpl = async () => response(404, { message: 'Not Found' })
    expect(await client(fetchImpl).getFile('nope')).toBeNull()
  })

  it('requests the content path with the configured branch', async () => {
    let url
    const fetchImpl = async (u) => { url = u; return response(404, {}) }
    await client(fetchImpl).getFile('guide/install')
    expect(url).toContain('/repos/me/wiki/contents/content/guide/install.md')
    expect(url).toContain('ref=main')
  })
})

describe('commitFile', () => {
  it('sends a PUT with base64 content, branch and sha', async () => {
    let request
    const fetchImpl = async (url, init) => {
      request = { url, init, body: JSON.parse(init.body) }
      return response(200, { commit: { sha: 'c1' }, content: { sha: 'file-sha', html_url: 'https://github.com/me/wiki/blob/main/x.md' } })
    }
    const result = await client(fetchImpl).commitFile('content/home.md', '# New', 'Update home', 'sha1')
    expect(request.init.method).toBe('PUT')
    expect(request.body.message).toBe('Update home')
    expect(request.body.branch).toBe('main')
    expect(request.body.sha).toBe('sha1')
    expect(atob(request.body.content)).toBe('# New')
    expect(result).toEqual({ commitSha: 'c1', sha: 'file-sha', htmlUrl: 'https://github.com/me/wiki/blob/main/x.md' })
  })

  it('creates a file without sha', async () => {
    let body
    const fetchImpl = async (url, init) => { body = JSON.parse(init.body); return response(200, { commit: {}, content: {} }) }
    await client(fetchImpl).commitFile('content/new.md', 'text', 'Create page')
    expect(body.sha).toBeUndefined()
  })

  it('maps 409 to a conflict message', async () => {
    const fetchImpl = async () => response(409, { message: 'conflict' })
    await expect(client(fetchImpl).commitFile('content/home.md', 'x', 'm', 'old'))
      .rejects.toThrow('Page was changed on GitHub; reload and retry')
  })

  it('maps 401 to a token message', async () => {
    const fetchImpl = async () => response(401, { message: 'bad creds' })
    await expect(client(fetchImpl).commitFile('content/home.md', 'x', 'm'))
      .rejects.toThrow('GitHub token invalid or expired')
  })
})

describe('listCommits', () => {
  it('maps the API response', async () => {
    const fetchImpl = async () => response(200, [{
      sha: 'abc123',
      commit: { message: 'Update home', author: { name: 'Ann', date: '2026-01-02T03:04:05Z' } }
    }])
    const commits = await client(fetchImpl).listCommits('content/home.md', 5)
    expect(commits).toEqual([{ sha: 'abc123', message: 'Update home', author: 'Ann', date: '2026-01-02T03:04:05Z' }])
  })
})

describe('getFileAt', () => {
  it('reads content at a specific ref', async () => {
    const fetchImpl = async () => response(200, { content: encodeBase64('old') })
    expect(await client(fetchImpl).getFileAt('content/home.md', 'sha0')).toBe('old')
  })
})
