import { buildTree } from '../../../lib/tree.js'

const SidebarNode = {
  name: 'SidebarNode',
  props: {
    node: { type: Object, required: true },
    active: { type: String, default: '' },
    depth: { type: Number, default: 0 }
  },
  data () {
    return { open: this.active === this.node.path || String(this.active).startsWith(this.node.path + '/') }
  },
  watch: {
    active (value) {
      if (value === this.node.path || String(value).startsWith(this.node.path + '/')) this.open = true
    }
  },
  methods: {
    go (path) { this.$emit('navigate', 'page', path) }
  },
  template: `
    <div class="tree-node">
      <v-list-item
        v-if="node.type === 'page'"
        :class="{ 'v-list-item--active': active === node.path }"
        :style="{ paddingLeft: (16 + depth * 12) + 'px' }"
        @click="go(node.path)"
      >
        <v-list-item-icon class="mr-2"><v-icon small>mdi-text-box-outline</v-icon></v-list-item-icon>
        <v-list-item-content><v-list-item-title>{{ node.name }}</v-list-item-title></v-list-item-content>
      </v-list-item>

      <template v-else>
        <v-list-item
          :style="{ paddingLeft: (16 + depth * 12) + 'px' }"
          @click="open = !open"
        >
          <v-list-item-icon class="mr-2"><v-icon small>{{ open ? 'mdi-folder-open' : 'mdi-folder' }}</v-icon></v-list-item-icon>
          <v-list-item-content><v-list-item-title>{{ node.name }}</v-list-item-title></v-list-item-content>
          <v-list-item-icon class="mr-0"><v-icon small>{{ open ? 'mdi-chevron-up' : 'mdi-chevron-down' }}</v-icon></v-list-item-icon>
        </v-list-item>
        <div v-show="open" class="tree-children">
          <sidebar-node
            v-for="child in node.children"
            :key="child.path"
            :node="child"
            :active="active"
            :depth="depth + 1"
            @navigate="(type, path) => $emit('navigate', type, path)"
          />
        </div>
      </template>
    </div>
  `
}

export default {
  name: 'NavSidebar',
  components: { SidebarNode },
  props: {
    value: { type: Boolean, default: true },
    pages: { type: Array, default: () => [] },
    active: { type: String, default: 'home' }
  },
  data: () => ({ browse: true }),
  computed: {
    tree () { return buildTree(this.pages.filter(p => p.path !== 'home')) }
  },
  template: `
    <v-navigation-drawer
      app clipped
      :value="value" @input="$emit('input', $event)"
      width="256" class="wiki-drawer"
      color="#1976D2" dark
    >
      <div class="wiki-sidebar-top">
        <v-btn text small class="sidebar-top-btn" @click="$emit('navigate', 'page', 'home')">
          <v-icon left small>mdi-home</v-icon> Home
        </v-btn>
        <v-btn text small class="sidebar-top-btn" @click="browse = !browse">
          <v-icon left small>mdi-file-tree</v-icon> Browse
        </v-btn>
      </div>
      <v-list v-show="browse" dense nav>
        <v-subheader>Navigation</v-subheader>
        <sidebar-node
          v-for="node in tree"
          :key="node.path"
          :node="node"
          :active="active"
          @navigate="(type, path) => $emit('navigate', type, path)"
        />
        <v-list-item v-if="tree.length === 0" disabled>
          <v-list-item-content><v-list-item-title>No pages yet</v-list-item-title></v-list-item-content>
        </v-list-item>
      </v-list>
    </v-navigation-drawer>
  `
}
