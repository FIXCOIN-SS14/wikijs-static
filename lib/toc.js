export function tocItems (headings) {
  return (headings || []).filter(h => h.level >= 2 && h.level <= 6)
}
