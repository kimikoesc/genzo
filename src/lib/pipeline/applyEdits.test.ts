import { describe, expect, it } from 'vitest'
import { DEFAULT_EDITS } from '../edits'
import { applyEdits } from './applyEdits'
import type { PixelData } from './types'

/** A 2x2 test image with black, white, a mid gray and a saturated color. */
function testImage(): PixelData {
  // prettier-ignore
  const data = new Uint8ClampedArray([
    0, 0, 0, 255,       255, 255, 255, 255,
    128, 128, 128, 255, 200, 40, 90, 255,
  ])
  return { data, width: 2, height: 2 }
}

describe('applyEdits', () => {
  it('leaves pixels unchanged with default edits', () => {
    const source = testImage()
    expect(applyEdits(source, DEFAULT_EDITS).data).toEqual(source.data)
  })

  it('does not modify the source pixels', () => {
    const source = testImage()
    const copy = new Uint8ClampedArray(source.data)
    applyEdits(source, { ...DEFAULT_EDITS, exposure: 2 })
    expect(source.data).toEqual(copy)
  })
})
