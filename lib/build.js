import { mkdir, readFile, writeFile, copyFile, rm, cp, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readContentDir, buildManifest } from './content.js'
import { buildSearchJson } from './search.js'
import { resolveSite } from './config.js'

export const ENGINE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const APP_DIR = path.join(ENGINE_ROOT, 'site')

// Files the build owns; content assets with the same path are skipped.
const RESERVED = ['index.html', '404.html', 'app.js', 'app.js.map', 'logo.svg', '.nojekyll', 'CNAME', 'data', 'css']
const RESERVED_PREFIXES = ['data/', 'css/']

async function walk (dir, acc = [], base = dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) await walk(full, acc, base)
    else acc.push({ full, rel: path.relative(base, full).split(path.sep).join('/') })
  }
  return acc
}

function renderTemplate (template, values) {
  return template.replace(/__([A-Z_]+)__/g, (match, key) => (key in values ? values[key] : match))
}

export async function buildSite ({
  root = process.cwd(),
  out,
  base,
  repo,
  branch,
  title,
  content,
  cname,
  clean = true,
  log = console.log
} = {}) {
  const site = await resolveSite(root, { overrides: { out, base, repo, branch, title, content, cname } })
  const pages = await readContentDir(site.contentDir).catch((err) => {
    if (err.code === 'ENOENT') throw new Error(`Content folder not found: ${site.contentRel}/`)
    throw err
  })
  if (pages.length === 0) {
    throw new Error(`No markdown pages found in ${path.relative(root, site.contentDir) || site.contentDir}/`)
  }

  const outDir = site.outDir
  if (clean) await rm(outDir, { recursive: true, force: true })
  const dataDir = path.join(outDir, 'data')
  const pagesDir = path.join(dataDir, 'pages')
  await mkdir(pagesDir, { recursive: true })

  // App shell: code, styles, icon and the prebuilt bundle.
  await cp(path.join(APP_DIR, 'css'), path.join(outDir, 'css'), { recursive: true })
  await copyFile(path.join(APP_DIR, 'logo.svg'), path.join(outDir, 'logo.svg'))
  const bundle = path.join(APP_DIR, 'app.js')
  await copyFile(bundle, path.join(outDir, 'app.js')).catch(async () => {
    throw new Error(`site/app.js is missing. Run "npm run build:app" in ${ENGINE_ROOT} to bundle it.`)
  })

  const template = await readFile(path.join(APP_DIR, 'index.template.html'), 'utf8')
  const html = renderTemplate(template, {
    BASE: site.base,
    REPO: site.repoSlug,
    BRANCH: site.branch,
    TITLE: site.title,
    DESCRIPTION: site.description
  })
  await writeFile(path.join(outDir, 'index.html'), html)
  await writeFile(path.join(outDir, '404.html'), html)
  await writeFile(path.join(outDir, '.nojekyll'), '')
  if (site.cname) await writeFile(path.join(outDir, 'CNAME'), `${site.cname}\n`)

  await writeFile(path.join(dataDir, 'manifest.json'), JSON.stringify(buildManifest(pages), null, 2))
  await writeFile(path.join(dataDir, 'search-index.json'), buildSearchJson(pages))
  await writeFile(path.join(dataDir, 'site.json'), JSON.stringify({
    title: site.title,
    name: site.title,
    description: site.description,
    owner: site.owner,
    repo: site.repo,
    branch: site.branch,
    base: site.base,
    content: site.contentRel,
    editable: site.editable
  }, null, 2))

  for (const page of pages) {
    const target = path.join(pagesDir, `${page.path}.md`)
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, page.source)
  }

  // Non-markdown files (images, PDFs) are mirrored so relative links keep working.
  const assets = []
  const skipped = []
  for (const file of await walk(site.contentDir)) {
    if (/\.md$/i.test(file.rel)) continue
    if (RESERVED.includes(file.rel) || RESERVED_PREFIXES.some(prefix => file.rel.startsWith(prefix))) {
      skipped.push(file.rel)
      continue
    }
    const target = path.join(outDir, file.rel)
    await mkdir(path.dirname(target), { recursive: true })
    await copyFile(file.full, target)
    assets.push(file.rel)
  }
  for (const rel of skipped) log(`skipped content/${rel}: the path is reserved by the site shell`)

  const size = await stat(path.join(outDir, 'app.js'))
  log(`built ${pages.length} page${pages.length === 1 ? '' : 's'}${assets.length ? ` + ${assets.length} asset${assets.length === 1 ? '' : 's'}` : ''} → ${path.relative(root, outDir) || outDir} (base ${site.base}, bundle ${Math.round(size.size / 1024)} kB)`)

  return { site, pages, assets, outDir }
}
