import { hasRepo, clientFor, ensureToken } from '../github-session.js'

export default {
  name: 'HistoryView',
  props: {
    pagePath: { type: String, required: true },
    site: { type: Object, required: true }
  },
  data: () => ({
    commits: [],
    loading: true,
    error: '',
    status: '',
    viewOpen: false,
    viewing: null,
    restoreBusy: false
  }),
  watch: {
    pagePath: { immediate: true, handler: 'load' }
  },
  methods: {
    async load (path) {
      this.loading = true
      this.error = ''
      this.status = ''
      this.commits = []
      if (!hasRepo(this.site)) {
        this.error = 'This wiki is not connected to a GitHub repository, so there is no history.'
        this.loading = false
        return
      }
      try {
        this.commits = await clientFor(this.site).listCommits(path)
      } catch (err) {
        this.error = err.message
      } finally {
        if (this.pagePath === path) this.loading = false
      }
    },
    formatDate (date) {
      if (!date) return ''
      return new Date(date).toLocaleString(undefined, {
        year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
      })
    },
    firstLine (message) { return String(message || '').split('\n')[0] },
    async view (commit) {
      try {
        this.viewing = { commit, content: await clientFor(this.site).getFileAt(this.pagePath, commit.sha) }
        this.viewOpen = true
      } catch (err) {
        this.error = err.message
      }
    },
    async restore (commit) {
      if (!window.confirm(`Restore this page to the version from ${this.formatDate(commit.date)}?`)) return
      if (!ensureToken()) { this.error = 'A GitHub token is required to restore versions.'; return }
      this.restoreBusy = true
      this.error = ''
      try {
        const client = clientFor(this.site)
        const current = await client.getFile(this.pagePath)
        const old = await client.getFileAt(this.pagePath, commit.sha)
        await client.commitFile(this.pagePath, old, `Restore page ${this.pagePath} to ${commit.sha.slice(0, 7)}`, current?.sha)
        this.status = 'Restored. The site rebuilds in about a minute.'
        await this.load(this.pagePath)
      } catch (err) {
        this.error = err.message
      } finally {
        this.restoreBusy = false
      }
    }
  },
  template: `
    <div class="wiki-main">
      <div class="wiki-title-band">
        <h1 class="wiki-page-title">History: {{ pagePath }}</h1>
      </div>
      <div class="wiki-history-body">
        <div v-if="loading" class="shell-placeholder">Loading history…</div>
        <div v-else-if="error" class="shell-placeholder error--text">{{ error }}</div>
        <template v-else>
          <div v-if="status" class="history-status success--text">{{ status }}</div>
          <div v-if="commits.length === 0" class="shell-placeholder">No commits for this page yet.</div>
          <v-list v-else two-line class="history-list">
            <v-list-item v-for="commit in commits" :key="commit.sha">
              <v-list-item-icon><v-icon>mdi-source-commit</v-icon></v-list-item-icon>
              <v-list-item-content>
                <v-list-item-title>{{ firstLine(commit.message) }}</v-list-item-title>
                <v-list-item-subtitle>
                  {{ commit.author }} · {{ formatDate(commit.date) }} · {{ commit.sha.slice(0, 7) }}
                </v-list-item-subtitle>
              </v-list-item-content>
              <v-btn text small @click="view(commit)">View</v-btn>
              <v-btn text small :disabled="restoreBusy" @click="restore(commit)">Restore</v-btn>
            </v-list-item>
          </v-list>
        </template>
      </div>

      <v-dialog v-model="viewOpen" max-width="900" scrollable>
        <v-card>
          <v-card-title class="wiki-dialog-title">
            {{ viewing ? firstLine(viewing.commit.message) : '' }}
          </v-card-title>
          <v-card-text>
            <pre class="history-source">{{ viewing ? viewing.content : '' }}</pre>
          </v-card-text>
          <v-card-actions><v-spacer /><v-btn text @click="viewOpen = false">Close</v-btn></v-card-actions>
        </v-card>
      </v-dialog>
    </div>
  `
}
