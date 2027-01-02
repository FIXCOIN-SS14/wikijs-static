import { mkdtemp, rm, cp, readdir } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)

function git (cwd, args) {
  return run('git', args, { cwd, maxBuffer: 1024 * 1024 * 32 })
}

async function branchExists (root, remote, branch) {
  try {
    const { stdout } = await git(root, ['ls-remote', '--heads', remote, branch])
    return stdout.trim().length > 0
  } catch {
    return false
  }
}

async function gitIdentity (dir) {
  const read = async (key) => (await git(dir, ['config', '--get', key]).catch(() => ({ stdout: '' }))).stdout.trim()
  return {
    name: await read('user.name'),
    email: await read('user.email')
  }
}

/**
 * Publish a built site to a Git branch (gh-pages by default) so GitHub Pages
 * can serve it without Actions.
 */
export async function deployToBranch ({
  root = process.cwd(),
  outDir = path.resolve(root, 'dist'),
  remote = 'origin',
  branch = 'gh-pages',
  message,
  dryRun = false,
  log = console.log
}) {
  const { stdout: remoteUrl } = await git(root, ['remote', 'get-url', remote]).catch(() => {
    throw new Error(`git remote "${remote}" is not configured`)
  })
  const existing = await branchExists(root, remote, branch)
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'wikijs-deploy-'))
  const commitMessage = message || `Deploy ${new Date().toISOString()}`

  log(`publishing ${path.relative(root, outDir)} → ${remoteUrl.trim()} (${branch})`)

  try {
    if (existing) {
      await git(tmp, ['clone', '--depth', '1', '--branch', branch, remoteUrl.trim(), '.'])
    } else {
      await git(tmp, ['init', '-q'])
      await git(tmp, ['remote', 'add', 'origin', remoteUrl.trim()])
      await git(tmp, ['checkout', '-q', '-b', branch])
    }

    for (const entry of await readdir(tmp)) {
      if (entry === '.git') continue
      await rm(path.join(tmp, entry), { recursive: true, force: true })
    }
    await cp(outDir, tmp, { recursive: true })
    await git(tmp, ['add', '-A'])

    const status = await git(tmp, ['status', '--porcelain'])
    if (!status.stdout.trim()) {
      log('nothing changed; the branch already matches the build')
      return { changed: false, branch, url: remoteUrl.trim() }
    }

    const identity = await gitIdentity(tmp)
    const commitArgs = ['commit', '-q', '-m', commitMessage]
    if (!identity.name) commitArgs.unshift('-c', 'user.name=wikijs-static')
    if (!identity.email) commitArgs.unshift('-c', 'user.email=wikijs-static@users.noreply.github.com')
    await git(tmp, commitArgs)

    if (dryRun) {
      log(`dry run: would push ${commitMessage} to ${branch}`)
      return { changed: true, branch, pushed: false }
    }

    await git(tmp, ['push', 'origin', `HEAD:${branch}`])
    log(`pushed ${branch}`)
    return { changed: true, branch, pushed: true, url: remoteUrl.trim() }
  } finally {
    await rm(tmp, { recursive: true, force: true })
  }
}
