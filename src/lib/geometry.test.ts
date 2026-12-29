import { describe, expect, it } from 'vitest'
import { FULL_CROP, framedSize } from './geometry'

describe('framedSize', () => {
  const straighten = 0

  it('keeps the size when nothing is cropped or rotated', () => {
    expect(framedSize(300, 200, { crop: FULL_CROP, rotation: 0, straighten })).toEqual({
      width: 300,
      height: 200,
    })
  })

  it('swaps width and height for a 90° rotation', () => {
    expect(framedSize(300, 200, { crop: FULL_CROP, rotation: 90, straighten })).toEqual({
      width: 200,
      height: 300,
    })
  })

  it('applies the crop to the rotated frame', () => {
    const crop = { x: 0.25, y: 0, width: 0.5, height: 1 }
    expect(framedSize(300, 200, { crop, rotation: 90, straighten })).toEqual({
      width: 100,
      height: 300,
    })
  })
})
