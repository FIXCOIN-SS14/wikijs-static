import { createSearch, searchPages } from '../../../lib/search.js'
import { highlightParts } from '../../../lib/search-highlight.js'

export default {
  name: 'SearchOverlay',
  props: {
    value: { type: Boolean, default: false }
  },
  data: () => ({
    query: '',
    results: [],
    engine: null,
    selected: 0,
    loading: false,
    error: ''
  }),
  watch: {
    value (open) {
      if (open) this.open()
    }
  },
  methods: {
    async open () {
      this.$nextTick(() => this.$refs.input?.focus())
      if (this.engine || this.loading) return
      this.loading = true
      try {
        const res = await fetch('data/search-index.json')
        if (!res.ok) throw new Error(String(res.status))
        this.engine = createSearch(await res.text())
      } catch {
        this.error = 'Search index is unavailable.'
      } finally {
        this.loading = false
      }
    },
    close () { this.$emit('input', false) },
    run () {
      if (!this.engine) return
      this.results = searchPages(this.engine, this.query, { limit: 20 })
      this.selected = 0
    },
    terms () { return this.query.split(/\s+/).filter(Boolean) },
    parts (text) { return highlightParts(text || '', this.terms()) },
    go (result) {
      this.$emit('navigate', 'page', result.path)
      this.close()
    },
    onKey (event) {
      if (event.key === 'Escape') return this.close()
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        this.selected = Math.min(this.selected + 1, this.results.length - 1)
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        this.selected = Math.max(this.selected - 1, 0)
      } else if (event.key === 'Enter' && this.results[this.selected]) {
        this.go(this.results[this.selected])
      }
    }
  },
  template: `
    <div v-if="value" class="wiki-search-overlay" @click.self="close">
      <div class="wiki-search-panel">
        <v-text-field
          ref="input"
          v-model="query"
          class="wiki-search-input"
          placeholder="Search the wiki..."
          prepend-inner-icon="mdi-magnify"
          solo
          rounded
          hide-details
          autofocus
          @input="run"
          @keydown="onKey"
        />
        <div v-if="loading" class="wiki-search-empty">Loading index…</div>
        <div v-else-if="error" class="wiki-search-empty">{{ error }}</div>
        <div v-else-if="query && results.length === 0" class="wiki-search-empty">No results for “{{ query }}”</div>
        <div class="wiki-search-results">
          <div
            v-for="(result, i) in results"
            :key="result.path"
            class="wiki-search-result"
            :class="{ 'is-selected': i === selected }"
            @click="go(result)"
          >
            <v-icon class="mr-3">mdi-file-document-outline</v-icon>
            <div class="result-body">
              <div class="result-title">
                <span v-for="(part, j) in parts(result.title)" :key="'t' + j"
                  :class="{ 'search-hit': part.hit }">{{ part.text }}</span>
              </div>
              <div class="result-description" v-if="result.description">
                <span v-for="(part, j) in parts(result.description)" :key="'d' + j"
                  :class="{ 'search-hit': part.hit }">{{ part.text }}</span>
              </div>
              <div class="result-path">{{ result.path }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
}
