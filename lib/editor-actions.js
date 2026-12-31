export function wrapSelection (text, start, end, before, after = before) {
  const selected = text.slice(start, end)
  const next = text.slice(0, start) + before + selected + after + text.slice(end)
  return {
    text: next,
    selStart: start + before.length,
    selEnd: end + before.length
  }
}

export function prefixLines (text, start, end, prefix) {
  const lineStart = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1
  let lineEnd = text.indexOf('\n', end)
  if (lineEnd === -1) lineEnd = text.length
  const block = text.slice(lineStart, lineEnd)
  const prefixed = block.split('\n').map(line => `${prefix}${line}`).join('\n')
  const next = text.slice(0, lineStart) + prefixed + text.slice(lineEnd)
  return {
    text: next,
    selStart: lineStart,
    selEnd: lineStart + prefixed.length
  }
}
