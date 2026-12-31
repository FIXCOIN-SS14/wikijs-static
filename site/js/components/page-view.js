import { pageDataUrl, normalizeBase } from '../../../lib/paths.js'
import { renderMarkdown } from '../../../lib/markdown.js'
import { sanitizeHtml } from '../../../lib/sanitize.js'
import { rewriteLinks } from '../../../lib/link-rewrite.js'
import { createLoadGuard } from '../../../lib/load-guard.js'
import TocPanel from './toc-panel.js'

const base = normalizeBase(document.querySelector('base')?.getAttribute('href') || '/')

export default {
  name: 'PageView',
  components: { TocPanel },
  props: {
    pagePath: { type: String, required: true },
    manifest: { type: Object, default: () => ({ pages: [] }) }
  },
  data: () => ({
    html: '',
    headings: [],
    loading: false,
    notFound: false,
    error: '',
    fab: false,
    guard: null
  }),
  computed: {
    meta () {
      return this.manifest.pages.find(p => p.path === this.pagePath) || {}
    },
    breadcrumbs () {
      const parts = this.pagePath.split('/').filter(Boolean)
      const crumbs = []
      let acc = ''
      for (const part of parts) {
        acc = acc ? `${acc}/${part}` : part
        crumbs.push({ label: part.replace(/-/g, ' '), path: acc })
      }
      return crumbs
    },
    title () { return this.meta.title || this.pagePath.split('/').pop() },
    updated () {
      if (!this.meta.updatedAt) return ''
      return new Date(this.meta.updatedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
    }
  },
  watch: {
    pagePath: { immediate: true, handler: 'load' }
  },
  methods: {
    async load (path) {
      if (!this.guard) this.guard = createLoadGuard()
      const isCurrent = this.guard.begin()
      this.loading = true
      this.notFound = false
      this.error = ''
      this.html = ''
      this.headings = []
      try {
        const res = await fetch(pageDataUrl(path))
        if (!isCurrent()) return
        if (res.status === 404) {
          this.notFound = true
          document.title = 'Page not found · Wiki'
          return
        }
        if (!res.ok) throw new Error(String(res.status))
        const source = await res.text()
        if (!isCurrent()) return
        const rendered = renderMarkdown(source)
        this.html = sanitizeHtml(rewriteLinks(rendered.html, { base, pagePath: path }))
        this.headings = rendered.headings
        document.title = `${this.title} · Wiki`
      } catch (err) {
        if (isCurrent()) this.error = `Could not load this page (${err.message}).`
      } finally {
        if (isCurrent()) this.loading = false
      }
    },
    go (path) { this.$emit('navigate', 'page', path) }
  },
  template: `
    <div class="wiki-main">
      <div class="wiki-breadcrumbs">
        <a class="crumb-home" href="#" @click.prevent="go('home')"><v-icon small>mdi-home</v-icon></a>
        <template v-for="(crumb, i) in breadcrumbs">
          <span :key="'d' + i" class="mx-1 crumb-sep">/</span>
          <a :key="'c' + i" href="#" class="crumb" @click.prevent="go(crumb.path)">{{ crumb.label }}</a>
        </template>
      </div>

      <div class="wiki-title-band">
        <h1 class="wiki-page-title">{{ title }}</h1>
        <div v-if="meta.description" class="wiki-page-description">{{ meta.description }}</div>
      </div>

      <div class="wiki-page-meta" v-if="updated">
        <v-icon small class="mr-1">mdi-clock-outline</v-icon> Updated {{ updated }}
      </div>

      <div class="wiki-content-row">
        <toc-panel :headings="headings" />
        <article v-if="!loading && !notFound && !error" class="wiki-article wiki-fade-in" v-html="html"></article>
        <div v-else-if="loading" class="wiki-article shell-placeholder">Loading page…</div>
        <div v-else-if="error" class="wiki-article shell-placeholder">{{ error }}</div>
        <div v-else class="wiki-article wiki-missing">
          <p>This page does not exist yet.</p>
          <v-btn color="primary" @click="$emit('navigate', 'edit', pagePath)">Create this page</v-btn>
        </div>
      </div>

      <v-speed-dial
        v-if="!notFound"
        v-model="fab"
        fixed bottom right direction="top"
        class="wiki-speed-dial"
        color="primary"
      >
        <template v-slot:activator>
          <v-btn v-model="fab" color="primary" fab small>
            <v-icon>{{ fab ? 'mdi-close' : 'mdi-pencil' }}</v-icon>
          </v-btn>
        </template>
        <v-btn fab small @click="$emit('navigate', 'history', pagePath)"><v-icon>mdi-history</v-icon></v-btn>
        <v-btn fab small @click="$emit('navigate', 'source', pagePath)"><v-icon>mdi-code-tags</v-icon></v-btn>
        <v-btn fab small color="red" @click="$emit('delete', pagePath)"><v-icon>mdi-trash-can-outline</v-icon></v-btn>
      </v-speed-dial>
    </div>
  `
}
