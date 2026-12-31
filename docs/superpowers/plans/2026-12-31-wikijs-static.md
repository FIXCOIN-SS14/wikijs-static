# Статическая копия Wiki.js для GitHub Pages — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Статический сайт-вики, визуально и функционально повторяющий Wiki.js 2 (default theme), который целиком работает на GitHub Pages: markdown-статьи из репозитория, дерево навигации, поиск, редактор с сохранением через GitHub API, история коммитов.

**Architecture:** Одностраничное приложение на Vue 2.6 + Vuetify 2.3 (CDN, те же версии, что у Wiki.js), собственные ESM-модули собираются esbuild в один `site/app.js`. Контент — `content/**/*.md`; CI-скрипт строит `manifest.json`, поисковый индекс MiniSearch и копии страниц в `site/data/`. Роутинг — History API с `404.html`-фолбэком GitHub Pages и поддержкой базового пути репозитория. Чтение — статические файлы, запись (редактор) — GitHub REST API токеном из localStorage.

**Tech Stack:** Vue 2.6.14, Vuetify 2.3.15, MDI, Roboto, markdown-it, Prism, MiniSearch, DOMPurify, CodeMirror 5, esbuild, Vitest, GitHub Actions Pages.

**Spec:** `docs/superpowers/specs/2026-12-31-wikijs-static-design.md` + `docs/wikijs-visual-spec.md` (точные цвета/размеры).

## Global Constraints

- Только статика: никакого бэкенда, Node в рантайме страницы быть не должно.
- Версии UI: Vue `2.6.14`, Vuetify `2.3.15`, Roboto, материал-иконки — как в Wiki.js 2.5.
- Палитра из visual-spec: header `#000000`, primary/sidebar `#1976D2`, контент `#FFFFFF`, полоса заголовка `#F5F5F5`, breadcrumbs/футер `#EEEEEE`, текст `#424242`.
- TOC по умолчанию **слева** (`sdPosition: left`), колонка 3/12 lg / 2/12 xl, sticky top 64px.
- Сайдбар 256px, хедер 64px, футер «Powered by Wiki.js».
- Действия страницы — одно меню `mdi-file-document-edit-outline`: View, Edit, History, View Source, Convert, Duplicate, Move, Delete (Convert/Duplicate/Move — в первой версии скрыты или заглушки).
- Токен GitHub никогда не попадает в репозиторий; хранится в `localStorage` под ключом `wikijs-static:token`.
- Все URL ассетов и данных учитывают базовый путь Pages (`/repo-name/`); сайт должен работать и из корня, и из подкаталога.
- Прямые ссылки на статьи работают на Pages — через `404.html`-фолбэк.
- Русский интерфейс не обязателен; подписи — как в Wiki.js (английский), потому что цель — 1:1.

## Review Focus

- Прямой заход по адресу статьи на Pages (нет rewrite) — `404.html` должен поднять приложение и открыть нужную страницу, а не 404-заглушку.
- Публикация под `/repo-name/` — все пути (ассеты, данные, маршруты) обязаны учитывать базу; сломается при первом же деплое, если забыть.
- Сохранение из редактора без токена / с истёкшим токеном / при параллельной правке (409) — понятная ошибка и никакой потери текста.
- Raw HTML в markdown — вставляется только после DOMPurify; `<script>` не должен исполняться.
- Очень длинная статья или сотни статей — индекс поиска строится и грузится без зависания; заголовки TOC не дублируют id.

---

### Task 1: Каркас проекта и тестовый запуск

**Files:**
- Create: `package.json`, `.gitignore`, `vitest.config.js`, `tests/smoke.test.js`
- Create: `site/js/main.js` (заглушка), `content/home.md` (заглушка)

**Interfaces:**
- Produces: npm-скрипты `test`, `build:app`, `build`, `dev`; корневые каталоги `site/`, `content/`, `lib/`, `scripts/`, `tests/`.

- [ ] **Step 1: Создать `package.json`**

```json
{
  "name": "wikijs-static",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "vitest run",
    "build:app": "esbuild site/js/main.js --bundle --minify --sourcemap --outfile=site/app.js",
    "build": "node scripts/build.mjs && npm run build:app",
    "dev": "npm run build && serve site -l 8080"
  },
  "dependencies": {
    "dompurify": "^3.1.6",
    "markdown-it": "^14.1.0",
    "minisearch": "^7.1.0",
    "prismjs": "^1.29.0"
  },
  "devDependencies": {
    "esbuild": "^0.23.0",
    "gray-matter": "^4.0.3",
    "jsdom": "^24.1.0",
    "serve": "^14.2.3",
    "vitest": "^2.0.5"
  }
}
```

- [ ] **Step 2: Создать `.gitignore`** (`node_modules/`, `site/app.js`, `site/app.js.map`, `site/data/`)

- [ ] **Step 3: Создать `vitest.config.js`** с `test.environment: 'node'` и `include: ['tests/**/*.test.js']`

- [ ] **Step 4: Написать падающий тест** `tests/smoke.test.js`

```js
import { describe, it, expect } from 'vitest'
describe('smoke', () => { it('runs', () => { expect(1 + 1).toBe(2) }) })
```

- [ ] **Step 5: Установить зависимости и запустить**

Run: `npm install && npm test`
Expected: PASS, 1 тест.

- [ ] **Step 6: Коммит**

```bash
git init && git add package.json package-lock.json .gitignore vitest.config.js tests/smoke.test.js
git commit -m "chore: scaffold project and test tooling"
```

---

### Task 2: Markdown-рендерер и санитайзер

**Files:**
- Create: `lib/markdown.js`, `lib/sanitize.js`
- Test: `tests/markdown.test.js`, `tests/sanitize.test.js`

**Interfaces:**
- Produces:
  - `renderMarkdown(source: string) -> { html: string, headings: {level:number, text:string, id:string}[] }`
  - `plainText(source: string) -> string` (markdown → текст без тегов)
  - `sanitizeHtml(html: string) -> string` (DOMPurify)
- Consumes: ничего.

- [ ] **Step 1: Тесты**

```js
// tests/markdown.test.js
import { describe, it, expect } from 'vitest'
import { renderMarkdown, plainText } from '../lib/markdown.js'

describe('renderMarkdown', () => {
  it('adds unique ids to headings and lists them', () => {
    const { html, headings } = renderMarkdown('# Hello\n\n## Part\n\n## Part')
    expect(html).toContain('<h1 id="hello">')
    expect(headings.map(h => h.id)).toEqual(['hello', 'part', 'part-1'])
  })
  it('highlights fenced code with language class', () => {
    const { html } = renderMarkdown('```js\nconst a = 1\n```')
    expect(html).toContain('class="language-js"')
    expect(html).toContain('token keyword')
  })
  it('renders tables and task lists', () => {
    const { html } = renderMarkdown('| a | b |\n|---|---|\n| 1 | 2 |\n\n- [x] done')
    expect(html).toContain('<table>')
    expect(html).toContain('type="checkbox"')
  })
  it('opens external links in a new tab', () => {
    expect(renderMarkdown('[x](https://a.b)').html).toContain('target="_blank"')
  })
  it('plainText strips markup', () => {
    expect(plainText('# Title\n\n**bold** text')).not.toContain('#')
    expect(plainText('# Title\n\n**bold** text')).toContain('Title')
  })
})
```

```js
// tests/sanitize.test.js
// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { sanitizeHtml } from '../lib/sanitize.js'

describe('sanitizeHtml', () => {
  it('removes scripts', () => {
    expect(sanitizeHtml('<p>ok</p><script>alert(1)</script>')).not.toContain('<script')
  })
  it('keeps headings and code classes', () => {
    const out = sanitizeHtml('<h2 id="x">X</h2><pre class="prismjs"><code class="language-js">a</code></pre>')
    expect(out).toContain('<h2 id="x">')
    expect(out).toContain('class="prismjs"')
  })
})
```

- [ ] **Step 2: Запустить, убедиться, что падает** — `npm test -- tests/markdown.test.js` → FAIL (module not found).

- [ ] **Step 3: Реализовать `lib/markdown.js`**

```js
import MarkdownIt from 'markdown-it'
import Prism from 'prismjs'
import 'prismjs/components/prism-json.js'
import 'prismjs/components/prism-bash.js'
import 'prismjs/components/prism-css.js'
import 'prismjs/components/prism-markup.js'
import 'prismjs/components/prism-typescript.js'
import 'prismjs/components/prism-python.js'
import 'prismjs/components/prism-yaml.js'
```

- `md = new MarkdownIt({ html: true, linkify: true, typographer: false, highlight })`; `highlight` → `<pre class="prismjs language-X"><code class="language-X">…</code></pre>`; неизвестный язык — экранированный текст.
- Правило `heading_open`: вычислить slug (lowercase, без пунктуации, пробелы→`-`), при коллизии `-1`, `-2`; push в `env.headings`; id на `heading_open` и `heading_close` не нужен.
- Правило `link_open`: внешние `http(s)` → `target="_blank" rel="noopener"`.
- `plainText` = `renderMarkdown(src)` → убрать теги регуляркой + раскодировать базовые сущности.

- [ ] **Step 4: Реализовать `lib/sanitize.js`** — `DOMPurify.sanitize(html, { ADD_ATTR: ['target'], ALLOWED_URI_REGEXP: … })`, разрешить `class`, `id`.

- [ ] **Step 5: Тесты зелёные** — `npm test` → PASS.

- [ ] **Step 6: Коммит** — `feat: markdown renderer with heading ids and sanitizer`

---

### Task 3: Сборка контента — manifest, поисковый индекс, копии страниц

**Files:**
- Create: `lib/content.js`, `lib/search.js`, `scripts/build.mjs`
- Test: `tests/content.test.js`, `tests/search.test.js`
- Create: `content/home.md`, `content/guide/install.md` (примеры контента)

**Interfaces:**
- Produces:
  - `readContentDir(dir: string) -> Promise<Page[]>`; `Page = { path, file, title, description, source, headings }`
  - `buildManifest(pages: Page[]) -> { generatedAt: string, pages: {path,title,description,headings,updatedAt}[] }`
  - `buildSearchJson(pages: Page[]) -> string` (MiniSearch JSON)
  - `createSearch(json: string) -> MiniSearch`; `searchPages(engine, query, {limit?}) -> {path,title,description,score}[]`
- Consumes: `renderMarkdown`/`plainText` из Task 2.

- [ ] **Step 1: Тесты** (фикстуры создаются в `tests/fixtures/content/` во временном каталоге `os.tmpdir()`):
  - вложенный файл `guide/install.md` → `path: 'guide/install'`;
  - frontmatter `title:` переопределяет первый `#`;
  - без frontmatter заголовок берётся из первого h1;
  - `updatedAt` — ISO-строка mtime файла;
  - индекс: `searchPages(createSearch(buildSearchJson(pages)), 'install')` находит страницу;
  - поиск по слову из тела (не из заголовка) находит страницу.

- [ ] **Step 2: Убедиться, что падает** — `npm test -- tests/content.test.js`.

- [ ] **Step 3: Реализовать `lib/content.js`** — обход рекурсивно (`fs.promises.readdir` с `withFileTypes`), путь = относительный без `.md`, normalise `\`→`/`, сортировка по `path`, парсинг gray-matter, `headings` из `renderMarkdown`, `description` из frontmatter или пусто.

- [ ] **Step 4: Реализовать `lib/search.js`** — MiniSearch с полями `title` (boost 3), `description` (2), `text` (1), storeFields `path,title,description`; `fuzzy: 0.2`, `prefix: true`.

- [ ] **Step 5: Реализовать `scripts/build.mjs`**:
  - читать `content/`, писать `site/data/manifest.json`, `site/data/search-index.json`;
  - копировать каждую страницу в `site/data/pages/<path>.md`;
  - из `process.env.GITHUB_REPOSITORY` (`owner/repo`), `GITHUB_REF_NAME` (ветка) и `SITE_BASE` писать `site/data/site.json` (`{owner, repo, branch, base}`); локально — `{owner:'', repo:'', branch:'main', base:'/'}`;
  - из `site/index.template.html` рендерить `site/index.html` и `site/404.html`, подставляя `__BASE__`, `__REPO__`, `__BRANCH__`;
  - ошибка с кодом 1, если `content/` пуст.

- [ ] **Step 6: `npm test` и `npm run build`** → PASS; в `site/data/` появились `manifest.json`, `search-index.json`, `pages/*.md`, `site.json`.

- [ ] **Step 7: Коммит** — `feat: content pipeline and search index build`

---

### Task 4: Маршруты и базовый путь GitHub Pages

**Files:**
- Create: `lib/paths.js`
- Test: `tests/paths.test.js`

**Interfaces:**
- Produces:
  - `parseRoute(pathname: string, base: string) -> { type: 'page'|'edit'|'history'|'source', path: string }`
  - `hrefFor(type, path, base) -> string`
  - `pageDataUrl(path) -> string` (относительно `base`: `data/pages/<path>.md`)
  - `normalizeBase(base) -> string` (всегда `/` или `/x/`)
- Consumes: ничего.

- [ ] **Step 1: Тесты**
  - `parseRoute('/repo/', '/repo/')` → `{type:'page', path:'home'}` (дефолт `home`);
  - `parseRoute('/repo/guide/install', '/repo/')` → `{type:'page', path:'guide/install'}`;
  - `parseRoute('/repo/e/guide/install', '/repo/')` → `{type:'edit', path:'guide/install'}`;
  - `parseRoute('/repo/h/home', '/repo/')` → history; `/repo/s/home` → source;
  - `hrefFor('edit','guide/install','/repo/')` → `/repo/e/guide/install`;
  - база `/` и `/repo/`; завершающий слэш у статьи отбрасывается;
  - `decodeURIComponent` для пробелов/юникода.

- [ ] **Step 2: Убедиться, что падает.**

- [ ] **Step 3: Реализовать `lib/paths.js`** по сигнатурам; дефолтная страница — `home`; неизвестный префикс не ломает маршрут.

- [ ] **Step 4: `npm test` → PASS.**

- [ ] **Step 5: Коммит** — `feat: base-path aware routing`

---

### Task 5: Клиент GitHub API

**Files:**
- Create: `lib/github.js`
- Test: `tests/github.test.js`

**Interfaces:**
- Produces:
  - `createGitHubClient({ owner, repo, branch='main', token='', fetchImpl=fetch })`
  - методы: `getFile(path) -> {content, sha} | null`; `commitFile(path, content, message, sha?) -> {commitSha, htmlUrl}`; `deleteFile(path, message, sha) -> void`; `listCommits(path, limit=20) -> {sha, message, author, date}[]`; `getFileAt(path, ref) -> string`.
  - Все пути API — `content/<path>.md`.
  - Ошибки: `401` → `Error('GitHub token invalid or expired')`, `409/422` → `Error('Page was changed on GitHub; reload and retry')`, остальные → `Error('GitHub API error <status>')`.
- Consumes: ничего.

- [ ] **Step 1: Тесты с mock `fetchImpl`**:
  - `getFile` декодирует base64 с юникодом (`btoa(unescape(encodeURIComponent(...)))`-совместимо) и возвращает sha;
  - 404 → `null` (страница ещё не создана);
  - `commitFile` шлёт `PUT` с `content` в base64, `branch`, `sha` если передан, `Authorization: token <t>`;
  - `commitFile` без sha создаёт страницу;
  - `listCommits` мапит ответ API в `{sha, message, author, date}`;
  - 401 и 409 дают сообщения выше.

- [ ] **Step 2: Убедиться, что падает.**

- [ ] **Step 3: Реализовать `lib/github.js`** — base64 без Node API: `TextEncoder` + `btoa` (browser) / `Buffer` в тестах? Использовать `lib/base64.js`: `encodeBase64(str)` и `decodeBase64(str)` на `TextEncoder`/`TextDecoder` + `btoa`/`atob` (в Node 22 есть глобальные `btoa`/`atob`). Без отдельного файла — функции внутри `lib/github.js` и экспорт для тестов.

- [ ] **Step 4: `npm test` → PASS.**

- [ ] **Step 5: Коммит** — `feat: GitHub contents API client`

---

### Task 6: Оболочка приложения и тема Wiki.js

**Files:**
- Create: `site/index.template.html`, `site/css/app.css`, `site/css/prism.css`, `site/js/main.js`, `site/js/app.js`
- Modify: `scripts/build.mjs` (уже рендерит шаблон из Task 3)

**Interfaces:**
- Produces: глобальное приложение Vue (`window.app`), компонент-оболочку, `Vue.prototype.$site` (`{owner, repo, branch, base, name}`), загрузку `data/site.json` и `data/manifest.json` до первого рендера.
- Consumes: `parseRoute`, `hrefFor` (Task 4); `site.json` (Task 3).

- [ ] **Step 1: `site/index.template.html`** — подключить CDN:
  - `vue@2.6.14/dist/vue.min.js`, `vuetify@2.3.15/dist/vuetify.min.js`, `vuetify@2.3.15/dist/vuetify.min.css`,
  - `@mdi/font@6.9.96/css/materialdesignicons.min.css`, Roboto из Google Fonts;
  - `<base href="__BASE__">`, `<meta name="repo" content="__REPO__">`, `<meta name="branch" content="__BRANCH__">`, `site/css/app.css`, `site/app.js` (module);
  - контейнер `<div id="app"></div>`.

- [ ] **Step 2: `site/css/app.css`** — переменные из visual-spec: `#000` хедер, `#1976D2` сайдбар, `#F5F5F5` полоса заголовка, `#EEEEEE` breadcrumbs/футер, `#424242` текст, `#1565C0` h1 с градиентным подчёркиванием, inline code `#E8EAF6/#283593`, `.prismjs` `#212121`; шрифты Roboto/Roboto Mono; отступы Vuetify.
- [ ] **Step 3: `site/js/app.js`** — `Vue.use(Vuetify)`; тема `{ primary:'#1976D2', accent:'#82B1FF' }`, `icons: { iconfont: 'mdi' }`; регистрация компонентов; загрузка `site.json` и `manifest.json`; `window.app = new Vue({...}).$mount('#app')`.
- [ ] **Step 4: `site/js/main.js`** — точка входа esbuild: импорты `app.js` и будущих компонентов.

- [ ] **Step 5: Визуальная проверка** — `npm run dev`, открыть `http://localhost:8080/`: чёрная шапка, синий сайдбар 256px, контент, футер «Powered by Wiki.js». Сравнить с эталонным скриншотом Wiki.js (visual-spec).

- [ ] **Step 6: Коммит** — `feat: Vue/Vuetify app shell with Wiki.js theme`

---

### Task 7: Дерево навигации в сайдбаре

**Files:**
- Create: `lib/tree.js`, `site/js/components/sidebar-tree.js`
- Test: `tests/tree.test.js`

**Interfaces:**
- Produces:
  - `buildTree(pages: {path,title}[]) -> Node[]`; `Node = {type:'page', name, path} | {type:'folder', name, path, children}`
  - Компонент `<sidebar-tree :pages="..." :active="..." @navigate="...">` — `v-list dense`, тёмные пункты на primary, иконки `mdi-folder`/`mdi-text-box`, свернутые папки по умолчанию, активная страница подсвечена.
- Consumes: `manifest.pages` (Task 3), `hrefFor` (Task 4).

- [ ] **Step 1: Тест `buildTree`** — `guide/install`, `guide/setup`, `home` → папка `guide` с двумя страницами и страница `home`; порядок: папки перед страницами? Сохранить алфавитный порядок путей.
- [ ] **Step 2: Убедиться, что падает.**
- [ ] **Step 3: Реализовать `lib/tree.js`** (чистая функция, без Vue).
- [ ] **Step 4: Реализовать компонент** — рекурсивный `<sidebar-node>`, `v-list-item` с `@click` → `router.navigate(hrefFor('page', path, base))`; вверху кнопка Home (как в MIXED-режиме).
- [ ] **Step 5: `npm test` → PASS; визуальная проверка дерева в `npm run dev`.**
- [ ] **Step 6: Коммит** — `feat: sidebar navigation tree`

---

### Task 8: Клиентский поиск

**Files:**
- Create: `site/js/components/search-bar.js`, `site/js/components/search-results.js`
- Modify: `site/js/app.js` (загрузка индекса)
- Test: `tests/search-ui.test.js` (логика фильтрации/подсветки — чистые функции в `lib/search-highlight.js`)

**Interfaces:**
- Produces:
  - `highlightMatches(text: string, terms: string[]) -> {text: string, hits: [number, number][]}[]` (чистая функция для подсветки)
  - UI: поле в хедере по центру (rounded solo), оверлей результатов `rgba(0,0,0,.9)` под хедером, белые скруглённые (7px) строки: иконка, заголовок, описание, путь; подсветка выбранной строки градиентом white→orange; клавиши ↑/↓/Enter/Esc.
- Consumes: `createSearch`, `searchPages` (Task 3).

- [ ] **Step 1: Тест `highlightMatches`** — находит регистронезависимые вхождения, возвращает диапазоны, корректно склеивает соседние.
- [ ] **Step 2: Убедиться, что падает.**
- [ ] **Step 3: Реализовать `lib/search-highlight.js`.**
- [ ] **Step 4: Реализовать `search-bar.js` + `search-results.js`** — по visual-spec; результат клика → маршрут страницы.
- [ ] **Step 5: `npm test` → PASS; визуальная проверка Search overlay.**
- [ ] **Step 6: Коммит** — `feat: client-side search UI`

---

### Task 9: Страница статьи

**Files:**
- Create: `site/js/components/page-view.js`, `site/js/components/toc-panel.js`, `site/js/components/page-actions.js`
- Modify: `site/js/app.js`, `site/js/main.js`
- Test: `tests/toc.test.js` (чистая `tocItems(headings)`)

**Interfaces:**
- Produces:
  - `tocItems(headings) -> {level, text, id}[]` — только h2–h6;
  - `<page-view :page-path>`: загрузка `data/pages/<path>.md`, `renderMarkdown` + `sanitizeHtml`, breadcrumbs (EEEEEE, home icon, `/`), полоса заголовка `#F5F5F5` 90px с `title`/`description`, контент 16px/1.5, TOC слева (sticky 64px), блок автора/даты, футер.
  - `<page-actions>`: одно меню `mdi-file-document-edit-outline` — View, Edit, History, View Source, Delete; speed dial снизу справа (History, Source, Delete).
  - Scroll-spy: активный пункт TOC при прокрутке.
- Consumes: Task 2 (render/sanitize), Task 3 (manifest/page md), Task 4 (route/href).

- [ ] **Step 1: Тест `tocItems`** — h1 отбрасывается, h2–h6 сохраняются с id.
- [ ] **Step 2: Убедиться, что падает.**
- [ ] **Step 3: Реализовать `tocItems` + компоненты** по visual-spec (заголовок `.headline` 24px #424242, h1 в контенте #1565C0 с градиентом, параграфы `padding-top:1rem`).
- [ ] **Step 4: Статическая загрузка страницы** — `fetch(pageDataUrl(path))`; 404 → экран «Page not found» с кнопкой Create page.
- [ ] **Step 5: Визуальная проверка** — сравнить со скриншотом Wiki.js: полосы, TOC, действия.
- [ ] **Step 6: Коммит** — `feat: page view with TOC and page actions`

---

### Task 10: Редактор

**Files:**
- Create: `site/js/views/editor-view.js`, `site/js/components/editor-toolbar.js`, `lib/editor-actions.js`
- Test: `tests/editor-actions.test.js`
- Modify: `site/index.template.html` (CodeMirror 5.65.16 + markdown mode + Continuelist addon из CDN)

**Interfaces:**
- Produces:
  - Чистые действия над текстом: `wrapSelection(text, selStart, selEnd, before, after) -> {text, selStart, selEnd}`, `prefixLines(text, selStart, selEnd, prefix)`.
  - Роут `e/<path>`: CodeMirror (markdown), тулбар в порядке visual-spec, превью-панель (`renderMarkdown`), fullscreen, Save/Cancel.
  - Сохранение: `createGitHubClient` → `commitFile('content/'+path+'.md', text, message, sha)`; при отсутствии токена — диалог ввода токена (сохраняется в localStorage); 409 — сообщение без потери текста.
  - Черновик — `localStorage['wikijs-static:draft:<path>']`, восстановление при повторном открытии.
- Consumes: Task 5 (GitHub client), Task 2 (render/sanitize), Task 4 (routes).

- [ ] **Step 1: Тесты `editor-actions`** — wrapSelection оборачивает выделение `**…**` и ставит курсор/выделение внутри; prefixLines добавляет `- ` к каждой строке выделения.
- [ ] **Step 2: Убедиться, что падает.**
- [ ] **Step 3: Реализовать `lib/editor-actions.js`.**
- [ ] **Step 4: Реализовать тулбар и редактор** — кнопки: Bold, Italic, Strikethrough, Heading (H1–H6), Subscript, Superscript, Blockquote (quote/info/success/warning/danger), UL, OL, Inline code, Keyboard key, HR, preview; левая рейка: link, fullscreen; панель синяя dense.
- [ ] **Step 5: Сохранение и создание страницы** — `e/<path>`; если файла нет — пустой редактор с подсказкой; Save → коммит; успех → переход на страницу.
- [ ] **Step 6: `npm test` → PASS; ручная проверка: правка `home.md` в `npm run dev` с токеном → коммит в репозитории.**
- [ ] **Step 7: Коммит** — `feat: Wiki.js-style markdown editor with GitHub save`

---

### Task 11: История и исходник

**Files:**
- Create: `site/js/components/history-view.js`, `site/js/components/source-view.js`
- Modify: `site/js/app.js`

**Interfaces:**
- Produces: роут `h/<path>` — список коммитов (автор, дата, сообщение, View/Restore), восстановление = `getFileAt(path, sha)` + `commitFile(...)`; роут `s/<path>` — raw markdown с кнопкой Copy.
- Consumes: Task 5.

- [ ] **Step 1: Ручной сценарий** — открыть `h/home`, проверить список коммитов реального файла; Restore создаёт новый коммит с содержимым выбранной версии.
- [ ] **Step 2: Реализовать `history-view`** (loading/error состояния: нет токена — читается публично, лимит API).
- [ ] **Step 3: Реализовать `source-view`.**
- [ ] **Step 4: Визуальная проверка страниц History/Source.**
- [ ] **Step 5: Коммит** — `feat: page history and source views`

---

### Task 12: Деплой на GitHub Pages, 404-фолбэк, README

**Files:**
- Create: `.github/workflows/pages.yml`, `README.md`
- Modify: `scripts/build.mjs` (генерация `404.html` — уже из шаблона)

**Interfaces:**
- Produces: публикация `site/` на Pages при пуше в `main`; прямой URL статьи работает; README с шагами настройки (репозиторий, Pages → GitHub Actions, токен с Contents: Read/Write, вход в редактор).

- [ ] **Step 1: Workflow** — `actions/checkout@v4`, `setup-node@v4` (node 22, cache npm), `npm ci`, `npm test`, `npm run build`, `upload-pages-artifact@v3` path `site`, job deploy с `deploy-pages@v4`; permissions `pages: write`, `id-token: write`; окружение `github-pages`.
- [ ] **Step 2: Проверить сборку локально с env** — `GITHUB_REPOSITORY=me/wikijs-static GITHUB_REF_NAME=main SITE_BASE=/wikijs-static/ npm run build`, открыть `site/index.html` через локальный сервер с префиксом (serve не умеет — проверить на Pages).
- [ ] **Step 3: Создать репозиторий и запушить** — только после подтверждения пользователя; `gh repo create FIXCOIN-SS14/wikijs-static --public --source=. --push`; включить Pages с источником GitHub Actions (`gh api -X POST repos/.../pages -f build_type=workflow`).
- [ ] **Step 4: Проверить живой сайт** — открыть `https://fixcoin-ss14.github.io/wikijs-static/`, прямой адрес статьи, поиск.
- [ ] **Step 5: README** и коммит — `feat: Pages deployment and docs`.

---

### Task 13: Финальная визуальная сверка

**Files:**
- Modify: `site/css/app.css`, компоненты по результатам.

**Interfaces:**
- Consumes: visual-spec, живой Wiki.js (docs.requarks.io) как эталон на скриншотах.

- [ ] **Step 1: Снять скриншоты** нашей страницы и Wiki.js (хедер, сайдбар, статья с TOC, поиск, редактор, история).
- [ ] **Step 2: Исправить расхождения** — по одной правке, с проверкой.
- [ ] **Step 3: Проверить мобильную ширину** (≤600px): сайдбар temporary, поиск-лупа, TOC скрыт/пониже.
- [ ] **Step 4: Коммит** — `style: visual parity pass with Wiki.js`.

---

## Self-Review

- **Покрытие спеки:** контент/manifest — Task 3; markdown — Task 2; навигация — Task 7; страница/TOC/actions — Task 9; поиск — Task 8; редактор — Task 10; история/откат — Task 11; тема — Task 6/13; деплой/404/база — Task 4/12; токен в localStorage — Task 10. Не-цели (аккаунты, комментарии, ассеты) не реализуются.
- **Типы:** `renderMarkdown`, `plainText`, `sanitizeHtml`, `parseRoute`, `hrefFor`, `pageDataUrl`, `createGitHubClient`, `buildTree`, `tocItems`, `wrapSelection` — совпадают между задачами.
- **Review Focus → тесты:** глубокая ссылка — Task 12 Step 4; база — Task 4; токен/409 — Task 5; санитайзер — Task 2; размер/индекс — Task 3/8.
