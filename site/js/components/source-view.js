import { hasRepo, clientFor } from '../github-session.js'
import { pageDataUrl } from '../../../lib/paths.js'

export default {
  name: 'SourceView',
  props: {
    pagePath: { type: String, required: true },
    site: { type: Object, required: true }
  },
  data: () => ({ content: '', loading: true, error: '', copied: false }),
  watch: {
    pagePath: { immediate: true, handler: 'load' }
  },
  methods: {
    async load (path) {
      this.loading = true
      this.error = ''
      this.content = ''
      try {
        if (hasRepo(this.site)) {
          const file = await clientFor(this.site).getFile(path)
          if (file) this.content = file.content
        } else {
          const res = await fetch(pageDataUrl(path))
          if (res.ok) this.content = await res.text()
        }
        if (!this.content) this.error = 'Page source is not available.'
      } catch (err) {
        this.error = err.message
      } finally {
        if (this.pagePath === path) this.loading = false
      }
    },
    async copy () {
      try {
        await navigator.clipboard.writeText(this.content)
        this.copied = true
        setTimeout(() => { this.copied = false }, 1500)
      } catch {
        this.error = 'Clipboard is not available in this browser.'
      }
    }
  },
  template: `
    <div class="wiki-main">
      <div class="wiki-title-band">
        <h1 class="wiki-page-title">Source: {{ pagePath }}</h1>
      </div>
      <div class="wiki-source-body">
        <div v-if="loading" class="shell-placeholder">Loading source…</div>
        <div v-else-if="error" class="shell-placeholder error--text">{{ error }}</div>
        <template v-else>
          <div class="source-actions">
            <v-btn text small @click="copy"><v-icon small class="mr-1">mdi-content-copy</v-icon>{{ copied ? 'Copied' : 'Copy' }}</v-btn>
          </div>
          <pre class="history-source">{{ content }}</pre>
        </template>
      </div>
    </div>
  `
}
