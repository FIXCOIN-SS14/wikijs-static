export default {
  name: 'NavSidebar',
  props: {
    value: { type: Boolean, default: true },
    pages: { type: Array, default: () => [] },
    active: { type: String, default: 'home' }
  },
  template: `
    <v-navigation-drawer
      app clipped
      :value="value" @input="$emit('input', $event)"
      width="256" class="wiki-drawer"
      color="#1976D2" dark
    >
      <v-list dense nav>
        <v-list-item :class="{ 'v-list-item--active': active === 'home' }" @click="$emit('navigate', 'page', 'home')">
          <v-list-item-icon><v-icon>mdi-home</v-icon></v-list-item-icon>
          <v-list-item-content><v-list-item-title>Home</v-list-item-title></v-list-item-content>
        </v-list-item>
        <v-divider class="my-2" />
        <v-subheader>Navigation</v-subheader>
        <v-list-item v-for="page in pages.filter(p => p.path !== 'home')" :key="page.path"
          :class="{ 'v-list-item--active': active === page.path }"
          @click="$emit('navigate', 'page', page.path)">
          <v-list-item-icon><v-icon>mdi-text-box-outline</v-icon></v-list-item-icon>
          <v-list-item-content><v-list-item-title>{{ page.title }}</v-list-item-title></v-list-item-content>
        </v-list-item>
      </v-list>
    </v-navigation-drawer>
  `
}
