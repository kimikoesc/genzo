import { describe, expect, it } from 'vitest'
import { clickSelection, emptySelection, type ClickModifiers } from './selection'

const ids = ['a', 'b', 'c', 'd', 'e']
const plain: ClickModifiers = { range: false, toggle: false }
const toggle: ClickModifiers = { range: false, toggle: true }
const range: ClickModifiers = { range: true, toggle: false }

const selectedOf = (state: { selected: Set<string> }) => [...state.selected].sort()

describe('clickSelection', () => {
  it('plain click selects only that photo', () => {
    const state = clickSelection({ selected: new Set(['a', 'b']), anchor: 'a' }, 'c', ids, plain)
    expect(selectedOf(state)).toEqual(['c'])
  })

  it('toggle click adds and removes', () => {
    const added = clickSelection(clickSelection(emptySelection, 'a', ids, plain), 'c', ids, toggle)
    expect(selectedOf(added)).toEqual(['a', 'c'])
    const removed = clickSelection(added, 'a', ids, toggle)
    expect(selectedOf(removed)).toEqual(['c'])
  })

  it('shift click selects the range from the anchor, in either direction', () => {
    const start = clickSelection(emptySelection, 'd', ids, plain)
    expect(selectedOf(clickSelection(start, 'b', ids, range))).toEqual(['b', 'c', 'd'])
    expect(selectedOf(clickSelection(start, 'e', ids, range))).toEqual(['d', 'e'])
  })

  it('shift click keeps photos selected earlier', () => {
    let state = clickSelection(emptySelection, 'a', ids, plain)
    state = clickSelection(state, 'd', ids, toggle) // anchor moves to d
    state = clickSelection(state, 'e', ids, range)
    expect(selectedOf(state)).toEqual(['a', 'd', 'e'])
  })

  it('shift click without an anchor acts like a plain click', () => {
    expect(selectedOf(clickSelection(emptySelection, 'c', ids, range))).toEqual(['c'])
  })
})
