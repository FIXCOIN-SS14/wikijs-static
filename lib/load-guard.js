export function createLoadGuard () {
  let latest = 0
  return {
    begin () {
      latest += 1
      const mine = latest
      return () => mine === latest
    }
  }
}
