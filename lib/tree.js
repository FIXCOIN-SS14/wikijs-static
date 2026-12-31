export function buildTree (pages) {
  const root = []
  const folders = new Map()

  for (const page of pages) {
    const parts = page.path.split('/').filter(Boolean)
    let level = root
    let prefix = ''
    for (let i = 0; i < parts.length - 1; i++) {
      prefix = prefix ? `${prefix}/${parts[i]}` : parts[i]
      let folder = folders.get(prefix)
      if (!folder) {
        folder = { type: 'folder', name: parts[i], path: prefix, children: [] }
        folders.set(prefix, folder)
        level.push(folder)
      }
      level = folder.children
    }
    level.push({
      type: 'page',
      name: page.title || parts[parts.length - 1],
      path: page.path
    })
  }

  return root
}
