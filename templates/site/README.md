# __TITLE__

Статическая вики на [wikijs-static](https://github.com/FIXCOIN-SS14/wikijs-static):
страницы — markdown в `content/`, сайт собирается в `dist/` и публикуется на GitHub Pages.

## Запуск

```bash
npm install     # один раз, ставит движок с GitHub
npm run dev     # http://localhost:8080
npm run build   # → dist/
```

## Публикация на GitHub Pages

1. Запушьте репозиторий на GitHub.
2. **Settings → Pages → Source: GitHub Actions**.
3. Каждый пуш в `main` пересобирает сайт (workflow `Deploy`).

Альтернатива без Actions — ветка `gh-pages`:

```bash
npm run build
npx wikijs-static deploy
```

## Страницы

- `content/home.md` — главная.
- `content/<папка>/<файл>.md` → `/<папка>/<файл>`, папки становятся группами в сайдбаре.
- Заголовок — из `title:` во frontmatter или первого `# Заголовок`.
- Картинки кладутся рядом с markdown и копируются в сборку.

## Импорт контента с GitHub

```bash
npx wikijs-static import owner/repo --path docs
```

Скачивает markdown и картинки из чужого репозитория в `content/`.
`README.md` становится главной страницей; существующие файлы не перезаписываются без `--force`.

## Редактирование в браузере

Меню страницы → **Edit**. Для сохранения нужен fine-grained GitHub token
с правом **Contents: Read and write** на этот репозиторий; он хранится только
в вашем браузере.
