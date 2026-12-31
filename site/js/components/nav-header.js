import PageActions from './page-actions.js'

export default {
  name: 'NavHeader',
  components: { PageActions },
  props: {
    site: { type: Object, required: true },
    pagePath: { type: String, default: 'home' }
  },
  template: `
    <v-app-bar app clipped-left color="black" dark flat height="64" class="wiki-header">
      <v-app-bar-nav-icon @click="$emit('toggle-drawer')" />
      <div class="wiki-logo"><img src="logo.svg" alt=""></div>
      <v-toolbar-title class="wiki-site-name">{{ site.name }}</v-toolbar-title>
      <div class="wiki-search-slot">
        <v-text-field
          dense solo rounded hide-details readonly
          prepend-inner-icon="mdi-magnify"
          placeholder="Search..."
          class="wiki-search-field"
          @click.native="$emit('search')"
          @focus="$emit('search')"
        />
      </div>
      <v-btn icon class="wiki-search-mobile" @click="$emit('search')"><v-icon>mdi-magnify</v-icon></v-btn>
      <page-actions :page-path="pagePath" @navigate="(type, path) => $emit('navigate', type, path)" @delete="path => $emit('delete', path)" />
      <v-btn icon @click="$emit('action', 'new')"><v-icon>mdi-file-plus-outline</v-icon></v-btn>
      <v-btn icon><v-icon>mdi-account-circle</v-icon></v-btn>
    </v-app-bar>
  `
}
