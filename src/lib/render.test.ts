import { describe, expect, it } from 'vitest'
import { DEFAULT_EDITS } from './edits'
import { exportFileName, isDefaultEdits } from './render'

describe('isDefaultEdits', () => {
  it('is true for the defaults, including a structured copy (as loaded from IndexedDB)', () => {
    expect(isDefaultEdits(DEFAULT_EDITS)).toBe(true)
    expect(isDefaultEdits(structuredClone(DEFAULT_EDITS))).toBe(true)
  })

  it('is false once anything changes, including nested values', () => {
    expect(isDefaultEdits({ ...DEFAULT_EDITS, exposure: 0.5 })).toBe(false)
    const hsl = { ...DEFAULT_EDITS.hsl, blue: { hue: 10, saturation: 0, luminance: 0 } }
    expect(isDefaultEdits({ ...DEFAULT_EDITS, hsl })).toBe(false)
  })
})

describe('exportFileName', () => {
  it('replaces the extension and marks the file as edited', () => {
    expect(exportFileName('beach.png')).toBe('beach-edited.jpg')
    expect(exportFileName('IMG_0001.HEIC')).toBe('IMG_0001-edited.jpg')
    expect(exportFileName('no-extension')).toBe('no-extension-edited.jpg')
  })
})
