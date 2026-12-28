import { describe, expect, it } from 'vitest'
import { comboOf } from './useKeyboardShortcuts'

const key = (key: string, mods: { meta?: boolean; ctrl?: boolean; shift?: boolean } = {}) => ({
  key,
  metaKey: mods.meta ?? false,
  ctrlKey: mods.ctrl ?? false,
  shiftKey: mods.shift ?? false,
})

describe('comboOf', () => {
  it('lowercases plain keys', () => {
    expect(comboOf(key('Escape'))).toBe('escape')
    expect(comboOf(key('\\'))).toBe('\\')
  })

  it('treats Cmd and Ctrl the same ("mod") so shortcuts work on every OS', () => {
    expect(comboOf(key('a', { meta: true }))).toBe('mod+a')
    expect(comboOf(key('a', { ctrl: true }))).toBe('mod+a')
  })

  it('adds shift, and matches the uppercase key Shift produces', () => {
    expect(comboOf(key('C', { meta: true, shift: true }))).toBe('mod+shift+c')
  })
})
