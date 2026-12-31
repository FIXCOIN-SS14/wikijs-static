export default {
  name: 'PageActions',
  props: { pagePath: { type: String, default: 'home' } },
  template: `
    <v-menu offset-y left>
      <template v-slot:activator="{ on, attrs }">
        <v-btn icon v-bind="attrs" v-on="on" title="Page actions">
          <v-icon>mdi-file-document-edit-outline</v-icon>
        </v-btn>
      </template>
      <v-list dense>
        <v-list-item @click="$emit('navigate', 'page', pagePath)">
          <v-list-item-icon><v-icon small>mdi-eye-outline</v-icon></v-list-item-icon>
          <v-list-item-title>View</v-list-item-title>
        </v-list-item>
        <v-list-item @click="$emit('navigate', 'edit', pagePath)">
          <v-list-item-icon><v-icon small>mdi-pencil-outline</v-icon></v-list-item-icon>
          <v-list-item-title>Edit</v-list-item-title>
        </v-list-item>
        <v-list-item @click="$emit('navigate', 'history', pagePath)">
          <v-list-item-icon><v-icon small>mdi-history</v-icon></v-list-item-icon>
          <v-list-item-title>History</v-list-item-title>
        </v-list-item>
        <v-list-item @click="$emit('navigate', 'source', pagePath)">
          <v-list-item-icon><v-icon small>mdi-code-tags</v-icon></v-list-item-icon>
          <v-list-item-title>View Source</v-list-item-title>
        </v-list-item>
        <v-divider />
        <v-list-item @click="$emit('delete', pagePath)">
          <v-list-item-icon><v-icon small color="red">mdi-trash-can-outline</v-icon></v-list-item-icon>
          <v-list-item-title class="red--text">Delete</v-list-item-title>
        </v-list-item>
      </v-list>
    </v-menu>
  `
}
