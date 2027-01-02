import { cp, readdir, readFile, writeFile, mkdir, rm, rename } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { humanize } from './config.js'
import { importFromGitHub } from './import-github.js'

const TEMPLATE_DIR = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'templates', 'site')
const TEXT_FILE = /\.(json|md|markdown|yml|yaml|html|txt)$/i

async function isEmptyDir (dir) {
  try {
    return (await readdir(dir)).length === 0
  } catch (err) {
    if (err.code === 'ENOENT') return true
    throw err
  }
}

async function renameIfPresent (from, to) {
  try {
    await rename(from, to)
  } catch (err) {
    if (err.code !== 'ENOENT') throw err
  }
}

async function substitute (dir, values) {
  const entries = await readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      await substitute(full, values)
      continue
    }
    if (!TEXT_FILE.test(entry.name)) continue
    const raw = await readFile(full, 'utf8')
    const next = raw.replace(/__([A-Z]+)__/g, (match, key) => (key in values ? values[key] : match))
    if (next !== raw) await writeFile(full, next)
  }
}

/** Scaffold a new wiki project. */
export async function scaffoldSite ({
  target,
  from = '',
  subpath = '',
  branch = '',
  force = false,
  token = '',
  log = console.log
}) {
  const root = path.resolve(target)
  const empty = await isEmptyDir(root)
  if (!empty && !force) {
    throw new Error(`${root} is not empty. Pick another folder or pass --force.`)
  }
  if (!empty && force) {
    for (const entry of await readdir(root)) await rm(path.join(root, entry), { recursive: true, force: true })
  }

  await mkdir(root, { recursive: true })
  await cp(TEMPLATE_DIR, root, { recursive: true })
  // npm never packs a file called .gitignore, so the template keeps it under another name.
  await renameIfPresent(path.join(root, 'gitignore.txt'), path.join(root, '.gitignore'))
  const name = path.basename(root) || 'wiki'
  await substitute(root, { NAME: name, TITLE: humanize(name) })

  let imported = null
  if (from) {
    imported = await importFromGitHub({
      source: from,
      subpath,
      branch: branch || undefined,
      dest: path.join(root, 'content'),
      token,
      force: true,
      log
    })
    log(`imported ${imported.imported.length} page(s) and ${imported.assets.length} asset(s) from ${imported.owner}/${imported.repo}@${imported.ref}`)
  }

  return { root, name, title: humanize(name), imported }
}

export { TEMPLATE_DIR }
