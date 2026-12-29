import { describe, expect, it } from 'vitest'
import { DEFAULT_EDITS, type Edits } from './edits'
import { pastableEdits } from './editsClipboard'

describe('pastableEdits', () => {
  const edited: Edits = {
    ...DEFAULT_EDITS,
    exposure: 1.5,
    temperature: 20,
    crop: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
    rotation: 90,
    straighten: 3,
    cropAspect: 1,
  }

  it('keeps the color and tone settings', () => {
    const pasted = pastableEdits(edited)
    expect(pasted.exposure).toBe(1.5)
    expect(pasted.temperature).toBe(20)
    expect(pasted.hsl).toBe(edited.hsl)
  })

  it('leaves out crop, rotation and straighten', () => {
    const pasted = pastableEdits(edited)
    expect(pasted).not.toHaveProperty('crop')
    expect(pasted).not.toHaveProperty('rotation')
    expect(pasted).not.toHaveProperty('straighten')
    expect(pasted).not.toHaveProperty('cropAspect')
  })
})
