---
title: Welcome
description: Start here
---

# Welcome

This wiki is a **GitHub repository**. Every page is a markdown file in `content/`,
and `npm run build` turns it into a static site for GitHub Pages.

## What to do next

1. Edit this file (`content/home.md`) or add new pages.
2. Run `npm run dev` to preview at http://localhost:8080.
3. Run `npm run build` to produce `dist/`.
4. Push to `main`; the included workflow publishes `dist/` to GitHub Pages.

## Adding pages

- `content/guide/install.md` → `/guide/install`, grouped under **guide** in the sidebar.
- The page title comes from frontmatter `title:` or the first `# heading`.
- Relative links to other files work: [Installation](guide/install.md).
- Images live next to the markdown and are copied into the build.
