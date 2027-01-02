#!/usr/bin/env node
import path from 'node:path'
import process from 'node:process'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline/promises'
import { buildSite } from '../lib/build.js'
import { importFromGitHub } from '../lib/import-github.js'
import { scaffoldSite } from '../lib/scaffold.js'
import { deployToBranch } from '../lib/deploy.js'
import { resolveSite, parseRepoSlug } from '../lib/config.js'
import { serveSite } from '../lib/serve.js'

const PKG = JSON.parse(await readFile(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'package.json'), 'utf8'))
const COMMANDS = new Set(['create', 'init', 'import', 'build', 'dev', 'deploy'])

const HELP = `
wikijs-static ${PKG.version} — статический движок вики для GitHub Pages
(короткое имя команды — wjs)

Использование:
  wikijs-static <команда> [опции]
  wjs owner/repo            короткая запись импорта: скачать markdown из GitHub

Команды:
  import <owner/repo>       скачать markdown из GitHub в content/
      --path docs           только эта папка; префикс срезается
      --branch main, --token <tok>, --content <dir>
      --force               перезаписать существующие страницы
      --no-assets           не копировать картинки
  create [папка]            создать новый сайт (по умолчанию ./my-wiki)
      --from owner/repo     сразу импортировать контент с GitHub
      --path docs           импортировать только папку репозитория
      --branch main         ветка источника (по умолчанию ветка по умолчанию)
      --force               писать в непустую папку
  build                     собрать dist/ для GitHub Pages
      --out dist, --base /repo/, --repo owner/name, --branch main, --cname example.com
  dev                       собрать и открыть локальный сервер (--port 8080)
  deploy                    собрать и запушить dist/ в ветку gh-pages
      --branch gh-pages, --remote origin, --dry-run, --yes, --no-build

Псевдонимы: get, add, pull → import; new → create; serve → dev; publish → deploy.

Примеры:
  npx wikijs-static create my-wiki --from FIXCOIN-SS14/ss14-docs --path docs
  npx wikijs-static import octocat/Hello-World
  npx wikijs-static build
  npx wikijs-static dev --port 3000
`

function parseArgs (argv) {
  const flags = {}
  const positional = []
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--') { positional.push(...argv.slice(i + 1)); break }
    if (arg.startsWith('--')) {
      const [rawKey, inline] = arg.slice(2).split('=')
      const key = rawKey.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
      if (inline !== undefined) flags[key] = inline
      else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('-')) flags[key] = argv[++i]
      else flags[key] = true
    } else if (/^-[a-zA-Z]$/.test(arg)) {
      const key = { y: 'yes', h: 'help', v: 'version' }[arg.slice(1)] || arg.slice(1)
      flags[key] = true
    } else {
      positional.push(arg)
    }
  }
  return { flags, positional }
}

function siteUrl (site) {
  if (!site.owner || !site.repo) return ''
  const host = site.repo.toLowerCase() === `${site.owner}.github.io`.toLowerCase()
    ? `https://${site.owner.toLowerCase()}.github.io/`
    : `https://${site.owner.toLowerCase()}.github.io/${site.repo}/`
  return host
}

async function requireSite (root) {
  const site = await resolveSite(root)
  if (!site.owner || !site.repo) {
    throw new Error('не удалось определить репозиторий: укажите "repo" в wiki.config.json или работайте внутри git-репозитория с remote origin')
  }
  return site
}

function displayPath (target) {
  const rel = path.relative(process.cwd(), target)
  return rel && !rel.startsWith('..') ? rel : target
}

async function commandCreate (positional, flags) {
  const target = positional[0] || 'my-wiki'
  const result = await scaffoldSite({
    target,
    from: typeof flags.from === 'string' ? flags.from : '',
    subpath: typeof flags.path === 'string' ? flags.path : '',
    branch: typeof flags.branch === 'string' ? flags.branch : '',
    force: Boolean(flags.force),
    token: typeof flags.token === 'string' ? flags.token : ''
  })
  console.log(`\nСоздан сайт: ${displayPath(result.root)}`)
  console.log('Дальше:')
  console.log(`  cd ${displayPath(result.root)}`)
  console.log('  npm install')
  console.log('  npm run dev')
  console.log('  git init && git add -A && git commit -m "init wiki" && git remote add origin <url> && git push -u origin main')
  console.log('Затем Settings → Pages → Source: GitHub Actions.')
  return 0
}

async function commandImport (positional, flags) {
  const source = positional[0]
  if (!source) throw new Error('укажите репозиторий: wikijs-static import owner/repo')
  const root = path.resolve(typeof flags.dir === 'string' ? flags.dir : '.')
  const site = await resolveSite(root)
  const dest = typeof flags.content === 'string' ? path.resolve(root, flags.content) : site.contentDir
  const result = await importFromGitHub({
    source,
    subpath: typeof flags.path === 'string' ? flags.path : '',
    branch: typeof flags.branch === 'string' ? flags.branch : '',
    dest,
    token: typeof flags.token === 'string' ? flags.token : '',
    assets: !flags.noAssets,
    force: Boolean(flags.force),
    log: console.log
  })
  console.log(`импортировано ${result.imported.length} стр. и ${result.assets.length} файлов из ${result.owner}/${result.repo}@${result.ref} → ${path.relative(root, dest)}`)
  if (result.imported.length) console.log(`  ${result.imported.slice(0, 10).join(', ')}${result.imported.length > 10 ? ` … +${result.imported.length - 10}` : ''}`)
  if (result.unchanged.length) console.log(`  пропущено (уже есть): ${result.unchanged.length} — используйте --force, чтобы перезаписать`)
  return 0
}

async function commandBuild (flags) {
  const root = path.resolve(typeof flags.dir === 'string' ? flags.dir : '.')
  const { site } = await buildSite({
    root,
    out: typeof flags.out === 'string' ? flags.out : undefined,
    base: typeof flags.base === 'string' ? flags.base : undefined,
    repo: typeof flags.repo === 'string' ? flags.repo : undefined,
    branch: typeof flags.branch === 'string' ? flags.branch : undefined,
    title: typeof flags.title === 'string' ? flags.title : undefined,
    cname: typeof flags.cname === 'string' ? flags.cname : undefined
  })
  const url = siteUrl(site)
  console.log(`Готово для GitHub Pages. Папка: ${path.relative(root, site.outDir)}${url ? ` → ${url}` : ''}`)
  return 0
}

async function commandDev (flags) {
  const root = path.resolve(typeof flags.dir === 'string' ? flags.dir : '.')
  const port = Number(flags.port || process.env.PORT || 8080)
  const { site } = await buildSite({ root, base: '/', out: typeof flags.out === 'string' ? flags.out : undefined })
  await serveSite({ dir: site.outDir, port })
  console.log('Ctrl+C — остановить')
  return new Promise(() => {})
}

async function commandDeploy (flags) {
  const root = path.resolve(typeof flags.dir === 'string' ? flags.dir : '.')
  const site = await requireSite(root)
  const branch = typeof flags.branch === 'string' ? flags.branch : 'gh-pages'
  if (!flags.noBuild) {
    await buildSite({ root })
  }
  const dryRun = Boolean(flags.dryRun)
  if (!dryRun && !flags.yes) {
    if (!process.stdin.isTTY) throw new Error('нужно подтверждение: запустите с --yes в неинтерактивном режиме')
    const rl = createInterface({ input: process.stdin, output: process.stdout })
    const answer = await rl.question(`Опубликовать ${path.relative(root, site.outDir)} в ветку "${branch}" репозитория origin? [y/N] `)
    rl.close()
    if (!/^y(es)?$/i.test(answer.trim())) {
      console.log('отменено')
      return 1
    }
  }
  await deployToBranch({ root, outDir: site.outDir, branch, dryRun })
  if (!dryRun) {
    const url = siteUrl(site)
    if (url) console.log(`Pages: ${url} (Settings → Pages → Source: Deploy from a branch → ${branch})`)
  }
  return 0
}

async function main () {
  const { flags, positional } = parseArgs(process.argv.slice(2))
  let [command] = positional
  let args = positional.slice(1)

  if (flags.version) { console.log(PKG.version); return 0 }
  if (flags.help || command === 'help' || command === '-h') { console.log(HELP); return 0 }
  if (!command) { console.log(HELP); return 0 }

  const ALIASES = { get: 'import', add: 'import', pull: 'import', new: 'create', serve: 'dev', publish: 'deploy' }
  if (ALIASES[command]) command = ALIASES[command]

  // `wjs owner/repo` is the short form of `import owner/repo`.
  if (!COMMANDS.has(command) && parseRepoSlug(command)) {
    args = [command, ...args]
    command = 'import'
  }

  const commands = {
    create: () => commandCreate(args, flags),
    init: () => commandCreate(args, flags),
    import: () => commandImport(args, flags),
    build: () => commandBuild(flags),
    dev: () => commandDev(flags),
    deploy: () => commandDeploy(flags)
  }
  if (!commands[command]) {
    console.error(`неизвестная команда: ${command}\n`)
    console.log(HELP)
    return 1
  }
  return commands[command]()
}

main().then(code => {
  if (code) process.exitCode = code
}).catch(err => {
  console.error(`ошибка: ${err.message}`)
  process.exitCode = 1
})
