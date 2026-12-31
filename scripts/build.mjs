import { mkdir, readFile, writeFile, copyFile, access } from 'node:fs/promises'
import path from 'node:path'
import { readContentDir, buildManifest } from '../lib/content.js'
import { buildSearchJson } from '../lib/search.js'

const contentDir = path.resolve('content')
const siteDir = path.resolve('site')
const dataDir = path.join(siteDir, 'data')
const pagesDir = path.join(dataDir, 'pages')

const pages = await readContentDir(contentDir)
if (pages.length === 0) {
  console.error('content/ has no markdown pages')
  process.exit(1)
}

await mkdir(pagesDir, { recursive: true })
await writeFile(
  path.join(dataDir, 'manifest.json'),
  JSON.stringify(buildManifest(pages), null, 2)
)
await writeFile(
  path.join(dataDir, 'search-index.json'),
  buildSearchJson(pages)
)

for (const page of pages) {
  const target = path.join(pagesDir, `${page.path}.md`)
  await mkdir(path.dirname(target), { recursive: true })
  await writeFile(target, page.source)
}

const repo = process.env.GITHUB_REPOSITORY || ''
const [owner = '', name = ''] = repo.split('/')
const branch = process.env.GITHUB_REF_NAME || 'main'
const userPages = name && name.toLowerCase() === `${owner}.github.io`.toLowerCase()
const base = process.env.SITE_BASE || (name && !userPages ? `/${name}/` : '/')

await writeFile(
  path.join(dataDir, 'site.json'),
  JSON.stringify({ owner, repo: name, branch, base }, null, 2)
)

// The HTML template arrives with the app shell task; render it when present.
const templatePath = path.join(siteDir, 'index.template.html')
try {
  await access(templatePath)
  const template = await readFile(templatePath, 'utf8')
  const html = template
    .replaceAll('__BASE__', base)
    .replaceAll('__REPO__', repo)
    .replaceAll('__BRANCH__', branch)
  await writeFile(path.join(siteDir, 'index.html'), html)
  await copyFile(path.join(siteDir, 'index.html'), path.join(siteDir, '404.html'))
} catch (err) {
  if (err.code !== 'ENOENT') throw err
  console.warn('site/index.template.html not found yet; skipping html rendering')
}

console.log(`built ${pages.length} pages → ${path.relative(process.cwd(), dataDir)}`)
