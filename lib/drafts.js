export function draftKey (path) {
  return `wikijs-static:draft:${path}`
}

export function shouldRestoreDraft (draft, remote) {
  return Boolean(draft) && draft !== remote
}
