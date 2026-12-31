import { tocItems } from '../../../lib/toc.js'

export default {
  name: 'TocPanel',
  props: { headings: { type: Array, default: () => [] } },
  data: () => ({ activeId: '' }),
  computed: {
    items () { return tocItems(this.headings) }
  },
  mounted () {
    window.addEventListener('scroll', this.onScroll, { passive: true })
    this.onScroll()
  },
  beforeDestroy () {
    window.removeEventListener('scroll', this.onScroll)
  },
  updated () { this.onScroll() },
  methods: {
    onScroll () {
      let current = ''
      for (const item of this.items) {
        const el = document.getElementById(item.id)
        if (el && el.getBoundingClientRect().top <= 120) current = item.id
      }
      if (!current && this.items.length) current = this.items[0].id
      this.activeId = current
    },
    jump (id, event) {
      event?.preventDefault()
      const el = document.getElementById(id)
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      this.activeId = id
    }
  },
  template: `
    <nav v-if="items.length" class="wiki-toc">
      <div class="toc-title">Table of Contents</div>
      <ul>
        <li v-for="item in items" :key="item.id" :class="'depth-' + item.level">
          <a :href="'#' + item.id" :class="{ active: activeId === item.id }" @click="jump(item.id, $event)">{{ item.text }}</a>
        </li>
      </ul>
    </nav>
  `
}
