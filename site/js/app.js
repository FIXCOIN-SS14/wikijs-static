import { parseRoute, hrefFor, normalizeBase } from '../../lib/paths.js'
import NavHeader from './components/nav-header.js'
import NavSidebar from './components/nav-sidebar.js'
import SearchOverlay from './components/search-overlay.js'
import PageView from './components/page-view.js'
import EditorView from './components/editor-view.js'
import HistoryView from './components/history-view.js'
import SourceView from './components/source-view.js'
import { clientFor, ensureToken, hasRepo } from './github-session.js'

const baseHref = document.querySelector('base')?.getAttribute('href') || '/'
const base = normalizeBase(baseHref)

const metaRepo = document.querySelector('meta[name="repo"]')?.getAttribute('content') || ''
const [owner = '', repo = ''] = metaRepo.split('/')
const branch = document.querySelector('meta[name="branch"]')?.getAttribute('content') || 'main'

const state = Vue.observable({
  site: { name: 'Wiki', owner, repo, branch, base },
  manifest: { pages: [] },
  route: parseRoute(location.pathname, base),
  drawer: window.innerWidth >= 960,
  searchOpen: false
})

async function loadJSON (url, fallback) {
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(String(res.status))
    return await res.json()
  } catch {
    return fallback
  }
}

function navigate (type, path, { replace = false } = {}) {
  const href = hrefFor(type, path, base)
  if (replace) history.replaceState({}, '', href)
  else history.pushState({}, '', href)
  state.route = parseRoute(location.pathname, base)
  window.scrollTo({ top: 0 })
}

window.addEventListener('popstate', () => {
  state.route = parseRoute(location.pathname, base)
})

Vue.use(Vuetify)
const vuetify = new Vuetify({
  theme: {
    themes: {
      light: {
        primary: '#1976D2',
        secondary: '#424242',
        accent: '#82B1FF',
        error: '#FF5252',
        info: '#2196F3',
        success: '#4CAF50',
        warning: '#FB8C00'
      }
    }
  },
  icons: { iconfont: 'mdi' }
})

new Vue({
  el: '#app',
  vuetify,
  components: { NavHeader, NavSidebar, SearchOverlay, PageView, EditorView, HistoryView, SourceView },
  data: () => state,
  methods: {
    navigate,
    toggleDrawer () { state.drawer = !state.drawer },
    createPage () { navigate('edit', 'new-page') },
    async confirmDelete (path) {
      if (!window.confirm('Delete this page? This cannot be undone.')) return
      if (!hasRepo(state.site)) { window.alert('This wiki is not connected to a GitHub repository.'); return }
      if (!ensureToken()) { window.alert('A GitHub token is required to delete pages.'); return }
      try {
        const client = clientFor(state.site)
        const file = await client.getFile(path)
        if (!file) { window.alert('Page not found in the repository.'); return }
        await client.deleteFile(path, `Delete page ${path}`, file.sha)
        window.alert('Deleted. The site rebuilds in about a minute.')
        navigate('page', 'home')
      } catch (err) {
        window.alert(err.message)
      }
    }
  },
  template: `
    <v-app>
      <nav-header :site="site" :page-path="route.path" @toggle-drawer="toggleDrawer" @search="searchOpen = true"
        @navigate="navigate" @delete="confirmDelete" @action="createPage" />
      <nav-sidebar v-model="drawer" :pages="manifest.pages" :active="route.path" @navigate="navigate" />
      <search-overlay v-model="searchOpen" @navigate="navigate" />
      <v-main>
        <page-view v-if="route.type === 'page'" :page-path="route.path" :manifest="manifest"
          @navigate="navigate" @delete="confirmDelete" />
        <editor-view v-else-if="route.type === 'edit'" :page-path="route.path" :site="site"
          @navigate="navigate" />
        <history-view v-else-if="route.type === 'history'" :page-path="route.path" :site="site" />
        <source-view v-else-if="route.type === 'source'" :page-path="route.path" :site="site" />
        <div v-else class="shell-placeholder">This view is coming up.</div>
      </v-main>
      <v-footer app inset class="wiki-footer">Powered by Wiki.js</v-footer>
    </v-app>
  `,
  async mounted () {
    const [site, manifest] = await Promise.all([
      loadJSON('data/site.json', state.site),
      loadJSON('data/manifest.json', { pages: [] })
    ])
    state.site = { ...state.site, ...site, name: site.name || site.title || state.site.name }
    state.manifest = manifest
    const title = document.querySelector('title')
    if (title && state.site.name) title.textContent = state.site.name
  }
})
