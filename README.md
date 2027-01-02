# wikijs-static

Движок статических вики для **GitHub Pages**: вид и логика Wiki.js 2, но без сервера
и базы данных. Страницы — markdown-файлы, из которых одна команда собирает готовый
к публикации сайт.

- **Импорт с GitHub.** `wikijs-static import owner/repo` скачивает markdown и картинки
  из любого репозитория в `content/`.
- **Сайт одной командой.** `wikijs-static create my-wiki` создаёт проект с конфигом,
  главной страницей и workflow для Pages.
- **Сборка под Pages.** `wikijs-static build` кладёт в `dist/` готовую структуру:
  `index.html`, `404.html` (SPA-фолбэк), `.nojekyll`, `CNAME`, `data/`, ассеты.
  Базовый путь (`/repo-name/`) вычисляется сам по git remote, CI или конфигу.
- **Публикация.** GitHub Actions из шаблона — или `wikijs-static deploy`, который
  собирает и пушит `dist/` в ветку `gh-pages`.

## Быстрый старт

```bash
# поставить движок один раз (даёт команды wikijs-static и wjs)
npm i -g github:FIXCOIN-SS14/wikijs-static

# скачать документацию из любого репозитория в content/ текущей папки
wjs owner/docs-repo --path docs

# новый сайт (сразу с импортом)
wjs new my-wiki --from owner/docs-repo --path docs
cd my-wiki && npm install && npm run dev     # http://localhost:8080
npm run build                                # → dist/
```

Без установки — то же через npx:

```bash
npx github:FIXCOIN-SS14/wikijs-static owner/docs-repo --path docs
npx github:FIXCOIN-SS14/wikijs-static create my-wiki
```

Дальше — `git init`, пуш на GitHub и **Settings → Pages → Source: GitHub Actions**.
Каждый пуш в `main` пересобирает сайт.

Внутри репозитория движка те же команды короче: `npm run build`, `npm run dev`.

## Команды

`wjs` — короткий псевдоним `wikijs-static`. Голый `wjs owner/repo` = `import`.
Также работают `get`, `add`, `pull` (импорт), `new` (create), `serve` (dev), `publish` (deploy).

| Команда | Что делает |
|---|---|
| `create [папка]` | новый сайт; `--from owner/repo`, `--path docs`, `--force` |
| `import owner/repo` | скачать markdown из GitHub в `content/`; `--path`, `--branch`, `--force`, `--no-assets`, `--token` |
| `build` | собрать `dist/`; `--out`, `--base`, `--repo`, `--branch`, `--cname` |
| `dev` | сборка с `base=/` и локальный сервер; `--port` |
| `deploy` | собрать и запушить в `gh-pages`; `--dry-run`, `--yes`, `--branch`, `--no-build` |

Импорт берёт `.md`/`.markdown` и картинки, пропускает `node_modules`, `.github`,
`dist`, `vendor`; корневой `README.md` становится главной страницей; существующие
файлы не перезаписываются без `--force`. Для приватных репозиториев нужен
`GITHUB_TOKEN` с доступом на чтение.

## Конфиг сайта — `wiki.config.json`

```json
{
  "title": "My Wiki",
  "description": "Короткое описание",
  "content": "content",
  "out": "dist",
  "branch": "main",
  "editable": true,
  "cname": "wiki.example.com"
}
```

Всё необязательно. Приоритет: флаги CLI → переменные CI (`GITHUB_REPOSITORY`,
`GITHUB_REF_NAME`, `SITE_BASE`) → конфиг → git remote.

- `content` — папка с markdown (можно `docs`).
- `base` — префикс пути; по умолчанию `/repo/` для проектных сайтов и `/` для
  `<owner>.github.io`.
- `cname` — свой домен; пишется в `dist/CNAME`.

## Как писать страницы

- `content/home.md` — главная.
- `content/guide/install.md` → `/guide/install`, папки становятся группами в сайдбаре.
- Заголовок — из frontmatter `title:` или первого `# Заголовок`.
- Ссылки на другие страницы — `[Install](guide/install.md)`; редактор сам превратит
  их в маршруты.
- Картинки лежат рядом с markdown и копируются в сборку.

## Редактирование в браузере

Меню страницы → **Edit** → **Save**. Нужен fine-grained GitHub token с правом
**Contents: Read and write** на репозиторий сайта; он хранится только в localStorage
браузера. Сохранение создаёт коммит, Pages пересобирается сам.

## Что внутри

```
bin/wikijs-static.mjs   CLI
lib/config.js           конфиг, repo, base
lib/build.js            сборка dist/
lib/import-github.js    импорт из GitHub
lib/deploy.js           публикация в gh-pages
lib/serve.js            локальный сервер
site/                   оболочка приложения (Vue 2 + Vuetify, собранный app.js)
templates/site/         шаблон нового сайта
content/                вики самого движка
```

GitHub Pages нельзя переписать на сервере, поэтому всё клиентское: `data/manifest.json`,
`data/search-index.json`, `data/pages/*.md` и SPA-роутер; `404.html` — копия
`index.html`, чтобы прямые ссылки на страницы работали.

## Ограничения

- Нет аккаунтов и ролей — запись определяется GitHub-токеном.
- Нет комментариев (giscus подключается отдельно).
- Загрузка файлов через UI не поддерживается: ассеты кладутся в репозиторий.

## Разработка

```bash
npm install
npm test          # vitest
npm run build:app # пересобрать site/app.js после правок site/js
npm run build     # собрать сайт движка
```

`site/app.js` коммитится: без него `build` у пользователей пакета не соберёт бандл.
