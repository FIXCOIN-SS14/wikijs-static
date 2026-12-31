import { parseRoute, hrefFor, normalizeBase } from '../../lib/paths.js'
import NavHeader from './components/nav-header.js'
import NavSidebar from './components/nav-sidebar.js'
import SearchOverlay from './components/search-overlay.js'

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
  components: { NavHeader, NavSidebar, SearchOverlay },
  data: () => state,
  computed: {
    breadcrumbs () {
      const parts = state.route.path.split('/').filter(Boolean)
      const crumbs = []
      let acc = ''
      for (const part of parts) {
        acc = acc ? `${acc}/${part}` : part
        crumbs.push({ label: part.replace(/-/g, ' '), path: acc })
      }
      return crumbs
    }
  },
  methods: {
    navigate,
    toggleDrawer () { state.drawer = !state.drawer }
  },
  template: `
    <v-app>
      <nav-header :site="site" @toggle-drawer="toggleDrawer" @search="searchOpen = true" @action="() => {}" />
      <nav-sidebar v-model="drawer" :pages="manifest.pages" :active="route.path" @navigate="navigate" />
      <search-overlay v-model="searchOpen" @navigate="navigate" />
      <v-main>
        <div class="wiki-main">
          <div class="wiki-breadcrumbs">
            <v-icon small class="mr-2">mdi-home</v-icon>
            <template v-for="(crumb, i) in breadcrumbs">
              <span :key="'c' + i" class="breadcrumb-part">{{ crumb.label }}</span>
              <span v-if="i < breadcrumbs.length - 1" :key="'d' + i" class="mx-2">/</span>
            </template>
          </div>
          <div class="wiki-title-band">
            <h1 class="wiki-page-title">{{ route.path === 'home' ? site.name : route.path }}</h1>
          </div>
          <div class="wiki-content-row">
            <div class="wiki-article">
              <p class="shell-placeholder">Loading wiki…</p>
            </div>
          </div>
        </div>
      </v-main>
      <v-footer app inset class="wiki-footer">Powered by Wiki.js</v-footer>
    </v-app>
  `,
  async mounted () {
    const [site, manifest] = await Promise.all([
      loadJSON('data/site.json', state.site),
      loadJSON('data/manifest.json', { pages: [] })
    ])
    state.site = { ...state.site, ...site, name: state.site.name }
    state.manifest = manifest
  }
})
