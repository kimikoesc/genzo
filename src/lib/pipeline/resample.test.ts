import { describe, expect, it } from 'vitest'
import { applyGeometryFloat, FULL_CROP } from '../geometry'
import { applyEdits, toFloatImage } from './applyEdits'
import { DEFAULT_EDITS } from '../edits'
import { scaleFloat } from './resample'
import type { FloatImage, PixelData } from './types'

/** A float image whose red channel numbers the pixels 0, 1, 2... (row by row). */
function numbered(width: number, height: number): FloatImage {
  const data = new Float32Array(width * height * 3)
  for (let p = 0; p < width * height; p++) data[p * 3] = p
  return { data, width, height }
}
const reds = (image: FloatImage) =>
  Array.from({ length: image.width * image.height }, (_, p) => Math.round(image.data[p * 3]))

describe('scaleFloat', () => {
  it('averages each block of pixels', () => {
    const small = scaleFloat(numbered(4, 2), 2)
    expect([small.width, small.height]).toEqual([2, 1])
    // Block 1 = pixels 0,1,4,5 → 2.5; block 2 = 2,3,6,7 → 4.5
    expect(Array.from(small.data.filter((_, i) => i % 3 === 0))).toEqual([2.5, 4.5])
  })

  it('returns the same image when already small enough', () => {
    const image = numbered(3, 2)
    expect(scaleFloat(image, 10)).toBe(image)
  })
})

describe('applyGeometryFloat', () => {
  const straighten = 0

  it('rotates 90° clockwise exactly, like the canvas version', () => {
    // 0 1 2      3 0
    // 3 4 5  →   4 1
    //            5 2
    const rotated = applyGeometryFloat(numbered(3, 2), {
      crop: FULL_CROP,
      rotation: 90,
      straighten,
    })
    expect([rotated.width, rotated.height]).toEqual([2, 3])
    expect(reds(rotated)).toEqual([3, 0, 4, 1, 5, 2])
  })

  it('crops to the requested region', () => {
    const crop = { x: 0.5, y: 0, width: 0.5, height: 1 }
    const cropped = applyGeometryFloat(numbered(4, 2), { crop, rotation: 0, straighten })
    expect(reds(cropped)).toEqual([2, 3, 6, 7])
  })
})

describe('applyEdits with float input (RAW)', () => {
  it('matches the 8-bit path when the floats hold the same values', () => {
    const data = new Uint8ClampedArray(16 * 16 * 4).map((_, i) => (i * 37) % 256)
    const pixels: PixelData = { data, width: 16, height: 16 }
    const edits = { ...DEFAULT_EDITS, exposure: 0.6, contrast: 25, vibrance: 30, clarity: 20 }
    expect(applyEdits(toFloatImage(pixels), edits).data).toEqual(applyEdits(pixels, edits).data)
  })
})
