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

  it('snaps a locked ratio exactly, even when the crop box is a pixel off', () => {
    // A "square" crop made on a rounded 1600×1067 preview of a 3000×2000 photo.
    const crop = { x: 0.1665, y: 0, width: 0.667, height: 1 }
    expect(framedSize(3000, 2000, { crop, rotation: 0, straighten })).toEqual({
      width: 2001,
      height: 2000,
    })
    expect(framedSize(3000, 2000, { crop, rotation: 0, straighten, cropAspect: 1 })).toEqual({
      width: 2000,
      height: 2000,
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
