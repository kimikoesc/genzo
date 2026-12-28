import { describe, expect, it } from 'vitest'
import { DEFAULT_EDITS } from '../edits'
import { applyEdits, STAGES, toFloatImage, toPixelData } from './applyEdits'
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

  it('gives the same result as running every stage one by one', () => {
    // A random 32x32 image covers all 256 values per channel many times over.
    const data = new Uint8ClampedArray(32 * 32 * 4).map(
      (_, i) => (i * 7919 + (i >> 2) * 104729) % 256,
    )
    const source: PixelData = { data, width: 32, height: 32 }
    const hsl = { ...DEFAULT_EDITS.hsl, red: { hue: 20, saturation: -30, luminance: 10 } }
    const edits = {
      ...DEFAULT_EDITS,
      temperature: 40,
      tint: -20,
      exposure: 0.7,
      contrast: 30,
      shadows: 40,
      highlights: -50,
      curves: {
        ...DEFAULT_EDITS.curves,
        blue: [
          { x: 0, y: 0.1 },
          { x: 1, y: 0.9 },
        ],
      },
      vibrance: 25,
      hsl,
      clarity: 30,
      vignette: -40,
      grain: 20,
    }

    const reference = toFloatImage(source)
    for (const stage of STAGES) stage(reference, edits)

    expect(applyEdits(source, edits).data).toEqual(toPixelData(reference).data)
  })
})
