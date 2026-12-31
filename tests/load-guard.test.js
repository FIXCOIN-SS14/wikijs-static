import { describe, it, expect } from 'vitest'
import { createLoadGuard } from '../lib/load-guard.js'
import { shouldRestoreDraft } from '../lib/drafts.js'

describe('createLoadGuard', () => {
  it('marks earlier requests stale once a newer one starts', () => {
    const guard = createLoadGuard()
    const first = guard.begin()
    const second = guard.begin()
    expect(first()).toBe(false)
    expect(second()).toBe(true)
  })
})

describe('shouldRestoreDraft', () => {
  it('restores only a draft that differs from the remote text', () => {
    expect(shouldRestoreDraft('', 'remote')).toBe(false)
    expect(shouldRestoreDraft('remote', 'remote')).toBe(false)
    expect(shouldRestoreDraft('draft', 'remote')).toBe(true)
  })
})
