import { renderMarkdown } from '../../../lib/markdown.js'
import { sanitizeHtml } from '../../../lib/sanitize.js'
import { wrapSelection, prefixLines } from '../../../lib/editor-actions.js'
import { pageDataUrl, normalizeBase } from '../../../lib/paths.js'
import { rewriteLinks } from '../../../lib/link-rewrite.js'
import { createLoadGuard } from '../../../lib/load-guard.js'
import { draftKey, shouldRestoreDraft } from '../../../lib/drafts.js'
import { hasRepo, clientFor, ensureToken, getToken, setToken } from '../github-session.js'

const base = normalizeBase(document.querySelector('base')?.getAttribute('href') || '/')

export default {
  name: 'EditorView',
  props: {
    pagePath: { type: String, required: true },
    site: { type: Object, required: true }
  },
  data: () => ({
    text: '',
    preview: false,
    fullscreen: false,
    saving: false,
    loading: true,
    status: '',
    error: '',
    sha: null,
    draftRestored: false,
    suppressDraft: false,
    guard: null,
    helpOpen: false,
    tokenDialog: false,
    tokenInput: ''
  }),
  computed: {
    previewHtml () {
      return sanitizeHtml(rewriteLinks(renderMarkdown(this.text).html, { base, pagePath: this.pagePath }))
    },
    isNew () { return this.sha === null },
    headings () { return [1, 2, 3, 4, 5, 6].map(level => ({ level, label: `H${level}` })) }
  },
  watch: {
    pagePath: { immediate: true, handler: 'load' }
  },
  mounted () {
    this.initCodeMirror()
  },
  beforeDestroy () {
    if (this.cm) this.cm.toTextArea()
  },
  methods: {
    initCodeMirror () {
      if (typeof CodeMirror === 'undefined' || this.cm) return
      const el = this.$refs.textarea
      if (!el) return
      this.cm = CodeMirror.fromTextArea(el, {
        mode: 'markdown',
        lineWrapping: true,
        lineNumbers: false,
        autofocus: true,
        extraKeys: {
          Enter: 'newlineAndIndentContinueMarkdownList'
        }
      })
      this.setEditorValue(this.text)
      this.cm.on('change', () => {
        this.text = this.cm.getValue()
        if (!this.suppressDraft) this.saveDraft()
      })
      this.$nextTick(() => this.cm.refresh())
    },
    async load (path) {
      if (!this.guard) this.guard = createLoadGuard()
      const isCurrent = this.guard.begin()
      this.loading = true
      this.error = ''
      this.status = ''
      this.draftRestored = false
      this.text = ''
      this.sha = null
      let remote = ''
      try {
        if (hasRepo(this.site)) {
          const file = await clientFor(this.site).getFile(path)
          if (file) {
            remote = file.content
            this.sha = file.sha
          }
        } else {
          const res = await fetch(pageDataUrl(path))
          if (res.ok) remote = await res.text()
        }
      } catch (err) {
        if (isCurrent()) this.error = `Could not read the page from GitHub (${err.message}).`
      }
      if (!isCurrent()) return
      let draft = ''
      try { draft = localStorage.getItem(draftKey(path)) || '' } catch { /* ignore */ }
      this.text = shouldRestoreDraft(draft, remote) ? draft : remote
      this.draftRestored = shouldRestoreDraft(draft, remote)
      this.loading = false
      await this.$nextTick()
      this.initCodeMirror()
      if (this.cm) {
        this.setEditorValue(this.text)
        this.cm.refresh()
        this.cm.focus()
      }
    },
    setEditorValue (text) {
      if (!this.cm) return
      this.suppressDraft = true
      this.cm.setValue(text)
      this.suppressDraft = false
    },
    saveDraft () {
      try {
        if (this.text.trim()) localStorage.setItem(draftKey(this.pagePath), this.text)
        else localStorage.removeItem(draftKey(this.pagePath))
      } catch { /* ignore */ }
    },
    clearDraft () {
      try { localStorage.removeItem(draftKey(this.pagePath)) } catch { /* ignore */ }
    },
    selection () {
      if (!this.cm) return { text: this.text, start: 0, end: 0 }
      const value = this.cm.getValue()
      const start = this.cm.indexFromPos(this.cm.getCursor('from'))
      const end = this.cm.indexFromPos(this.cm.getCursor('to'))
      return { text: value, start, end }
    },
    apply (result) {
      if (!this.cm) return
      this.cm.setValue(result.text)
      this.cm.setSelection(this.cm.posFromIndex(result.selStart), this.cm.posFromIndex(result.selEnd))
      this.cm.focus()
      this.text = result.text
    },
    wrap (before, after) {
      const s = this.selection()
      this.apply(wrapSelection(s.text, s.start, s.end, before, after))
    },
    prefix (prefix) {
      const s = this.selection()
      this.apply(prefixLines(s.text, s.start, s.end, prefix))
    },
    insert (snippet) {
      const s = this.selection()
      const next = s.text.slice(0, s.start) + snippet + s.text.slice(s.end)
      this.apply({ text: next, selStart: s.start + snippet.length, selEnd: s.start + snippet.length })
    },
    insertLink () {
      const url = window.prompt('Link URL (https://… or a wiki path):')
      if (!url) return
      const s = this.selection()
      const label = s.text.slice(s.start, s.end) || url
      const snippet = `[${label}](${url})`
      const next = s.text.slice(0, s.start) + snippet + s.text.slice(s.end)
      this.apply({ text: next, selStart: s.start + snippet.length, selEnd: s.start + snippet.length })
    },
    async save () {
      if (!hasRepo(this.site)) {
        this.error = 'This wiki is not connected to a GitHub repository.'
        return
      }
      if (!getToken() && !ensureToken()) {
        this.error = 'A GitHub token is required to save changes.'
        return
      }
      this.saving = true
      this.error = ''
      this.status = ''
      try {
        const message = this.isNew ? `Create page ${this.pagePath}` : `Update page ${this.pagePath}`
        const result = await clientFor(this.site).commitFile(this.pagePath, this.text, message, this.sha || undefined)
        this.sha = result.sha || this.sha
        this.clearDraft()
        this.status = 'Saved to GitHub. The site rebuilds in about a minute.'
        setTimeout(() => this.$emit('navigate', 'page', this.pagePath), 1400)
      } catch (err) {
        this.error = err.message
      } finally {
        this.saving = false
      }
    },
    cancel () { this.$emit('navigate', 'page', this.pagePath === 'new-page' ? 'home' : this.pagePath) },
    openTokenDialog () {
      this.tokenInput = ''
      this.tokenDialog = true
    },
    storeToken () {
      setToken(this.tokenInput.trim())
      this.tokenDialog = false
      this.status = this.tokenInput.trim() ? 'Token saved in this browser.' : 'Token removed.'
    }
  },
  template: `
    <div class="wiki-editor" :class="{ 'is-fullscreen': fullscreen }">
      <div class="wiki-editor-toolbar">
        <v-btn icon small @click="wrap('**', '**')" title="Bold"><v-icon small>mdi-format-bold</v-icon></v-btn>
        <v-btn icon small @click="wrap('_', '_')" title="Italic"><v-icon small>mdi-format-italic</v-icon></v-btn>
        <v-btn icon small @click="wrap('~~', '~~')" title="Strikethrough"><v-icon small>mdi-format-strikethrough</v-icon></v-btn>
        <v-menu offset-y>
          <template v-slot:activator="{ on }">
            <v-btn icon small v-on="on" title="Headings"><v-icon small>mdi-format-header-pound</v-icon></v-btn>
          </template>
          <v-list dense>
            <v-list-item v-for="h in headings" :key="h.level" @click="prefix('#'.repeat(h.level) + ' ')">
              <v-list-item-title>{{ h.label }}</v-list-item-title>
            </v-list-item>
          </v-list>
        </v-menu>
        <v-btn icon small @click="wrap('<sub>', '</sub>')" title="Subscript"><v-icon small>mdi-format-subscript</v-icon></v-btn>
        <v-btn icon small @click="wrap('<sup>', '</sup>')" title="Superscript"><v-icon small>mdi-format-superscript</v-icon></v-btn>
        <v-menu offset-y>
          <template v-slot:activator="{ on }">
            <v-btn icon small v-on="on" title="Blockquote"><v-icon small>mdi-format-quote-open</v-icon></v-btn>
          </template>
          <v-list dense>
            <v-list-item @click="prefix('> ')"><v-list-item-title>Quote</v-list-item-title></v-list-item>
            <v-list-item @click="prefix('> ')"><v-list-item-title class="success--text">Info</v-list-item-title></v-list-item>
            <v-list-item @click="prefix('> ')"><v-list-item-title class="primary--text">Success</v-list-item-title></v-list-item>
            <v-list-item @click="prefix('> ')"><v-list-item-title class="warning--text">Warning</v-list-item-title></v-list-item>
            <v-list-item @click="prefix('> ')"><v-list-item-title class="error--text">Danger</v-list-item-title></v-list-item>
          </v-list>
        </v-menu>
        <v-btn icon small @click="prefix('- ')" title="Bulleted list"><v-icon small>mdi-format-list-bulleted</v-icon></v-btn>
        <v-btn icon small @click="prefix('1. ')" title="Numbered list"><v-icon small>mdi-format-list-numbered</v-icon></v-btn>
        <v-btn icon small @click="wrap('\`', '\`')" title="Inline code"><v-icon small>mdi-code-tags</v-icon></v-btn>
        <v-btn icon small @click="wrap('<kbd>', '</kbd>')" title="Keyboard key"><v-icon small>mdi-keyboard-outline</v-icon></v-btn>
        <v-btn icon small @click="insert('\\n---\\n')" title="Horizontal rule"><v-icon small>mdi-minus</v-icon></v-btn>
        <v-spacer />
        <v-btn icon small @click="openTokenDialog" title="GitHub token"><v-icon small>mdi-key-variant</v-icon></v-btn>
        <v-btn icon small :color="preview ? 'white' : ''" @click="preview = !preview" title="Preview">
          <v-icon small>{{ preview ? 'mdi-eye-off-outline' : 'mdi-eye-outline' }}</v-icon>
        </v-btn>
      </div>

      <div class="wiki-editor-path">
        <v-icon small class="mr-1">mdi-file-document-edit-outline</v-icon>
        <span>{{ pagePath }}</span>
        <span v-if="draftRestored" class="draft-note">unsaved draft restored</span>
        <v-spacer />
        <v-btn icon x-small @click="insertLink" title="Insert link"><v-icon small>mdi-link-variant</v-icon></v-btn>
        <v-btn icon x-small @click="fullscreen = !fullscreen" title="Fullscreen"><v-icon small>mdi-arrow-expand-all</v-icon></v-btn>
        <v-btn icon x-small @click="helpOpen = true" title="Help"><v-icon small>mdi-help-circle-outline</v-icon></v-btn>
      </div>

      <div v-if="loading" class="shell-placeholder">Loading page…</div>
      <div v-else class="wiki-editor-body" :class="{ split: preview }">
        <textarea ref="textarea" class="wiki-editor-source"></textarea>
        <div v-if="preview" class="wiki-editor-preview wiki-article" v-html="previewHtml"></div>
      </div>

      <div class="wiki-editor-actions">
        <span class="editor-status" :class="{ 'error--text': error }">{{ error || status }}</span>
        <v-spacer />
        <v-btn text @click="cancel">Cancel</v-btn>
        <v-btn color="primary" :loading="saving" @click="save">Save</v-btn>
      </div>

      <v-dialog v-model="helpOpen" max-width="560">
        <v-card>
          <v-card-title class="wiki-dialog-title">Markdown help</v-card-title>
          <v-card-text>
            <p><code># Heading</code>, <code>**bold**</code>, <code>_italic_</code>, <code>\`code\`</code></p>
            <p><code>[text](https://link)</code>, <code>- item</code>, <code>1. item</code>, <code>&gt; quote</code></p>
            <p><code>\`\`\`js</code> opens a highlighted code block.</p>
          </v-card-text>
          <v-card-actions><v-spacer /><v-btn text @click="helpOpen = false">Close</v-btn></v-card-actions>
        </v-card>
      </v-dialog>

      <v-dialog v-model="tokenDialog" max-width="520">
        <v-card>
          <v-card-title class="wiki-dialog-title">GitHub token</v-card-title>
          <v-card-text>
            <p class="mb-2">A fine-grained token with <strong>Contents: Read and write</strong> for this repository.
            It is stored only in this browser.</p>
            <v-text-field v-model="tokenInput" label="Token" type="password" outlined dense />
          </v-card-text>
          <v-card-actions>
            <v-btn text color="error" @click="tokenInput = ''; storeToken()">Remove</v-btn>
            <v-spacer />
            <v-btn text @click="tokenDialog = false">Cancel</v-btn>
            <v-btn color="primary" @click="storeToken">Save token</v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>
    </div>
  `
}
