import { describe, expect, it } from 'vitest'
import {
  centeredCrop,
  lockedRatio,
  moveCrop,
  presetPixelRatio,
  resizeCrop,
  resizeCropBy,
} from './crop'
import { rotatedSize, straightenScale } from './geometry'

const half = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 }

describe('moveCrop', () => {
  it('moves the box and stops at the frame edges', () => {
    expect(moveCrop(half, 0.1, 0)).toEqual({ ...half, x: 0.35 })
    expect(moveCrop(half, 1, -1)).toEqual({ ...half, x: 0.5, y: 0 })
  })
})

describe('resizeCrop', () => {
  it('drags a corner while the opposite corner stays fixed', () => {
    const result = resizeCrop(half, 'se', { x: 0.9, y: 0.8 }, null)
    expect(result.x).toBe(0.25)
    expect(result.y).toBe(0.25)
    expect(result.width).toBeCloseTo(0.65)
    expect(result.height).toBeCloseTo(0.55)
  })

  it('works when dragged past the fixed corner direction limits', () => {
    const result = resizeCrop(half, 'nw', { x: -1, y: -1 }, null)
    expect(result).toEqual({ x: 0, y: 0, width: 0.75, height: 0.75 })
  })

  it('never gets smaller than the minimum size', () => {
    const result = resizeCrop(half, 'se', { x: 0.25, y: 0.25 }, null)
    expect(result.width).toBeGreaterThan(0)
    expect(result.height).toBeGreaterThan(0)
  })

  it('keeps a locked ratio and stays inside the frame', () => {
    const result = resizeCrop(half, 'se', { x: 1, y: 0.6 }, 2)
    expect(result.width / result.height).toBeCloseTo(2)
    expect(result.x + result.width).toBeLessThanOrEqual(1 + 1e-9)
    expect(result.y + result.height).toBeLessThanOrEqual(1 + 1e-9)
  })
})

describe('centeredCrop', () => {
  it('is as large as possible and centered', () => {
    expect(centeredCrop(2)).toEqual({ x: 0, y: 0.25, width: 1, height: 0.5 })
    expect(centeredCrop(0.5)).toEqual({ x: 0.25, y: 0, width: 0.5, height: 1 })
  })
})

describe('lockedRatio', () => {
  it('converts pixel ratios to frame units', () => {
    // 1:1 on a 3:2 landscape photo: frame units must be narrower than tall.
    expect(lockedRatio('1:1', 1.5)).toBeCloseTo(1 / 1.5)
    expect(lockedRatio('original', 1.5)).toBe(1)
    expect(lockedRatio('free', 1.5)).toBeNull()
  })

  it('flips presets to match a portrait photo', () => {
    // 3:2 on a 2:3 portrait photo becomes 2:3, which is the frame's own shape.
    expect(lockedRatio('3:2', 2 / 3)).toBeCloseTo(1)
  })
})

describe('geometry helpers', () => {
  it('swaps width and height for quarter turns', () => {
    expect(rotatedSize(300, 200, 90)).toEqual({ width: 200, height: 300 })
    expect(rotatedSize(300, 200, 180)).toEqual({ width: 300, height: 200 })
  })

  it('needs no enlargement when not straightened, more as the angle grows', () => {
    expect(straightenScale(300, 200, 0)).toBe(1)
    expect(straightenScale(300, 200, 10)).toBeGreaterThan(1)
    expect(straightenScale(300, 200, 20)).toBeGreaterThan(straightenScale(300, 200, 10))
  })
})

describe('resizeCropBy', () => {
  const crop = { x: 0.1, y: 0.1, width: 0.5, height: 0.5 }

  it('grows or shrinks one side at a time when free-form', () => {
    expect(resizeCropBy(crop, 0.1, 0, null)).toEqual({ x: 0.1, y: 0.1, width: 0.6, height: 0.5 })
    const shorter = resizeCropBy(crop, 0, -0.1, null)
    expect(shorter.height).toBeCloseTo(0.4)
    expect(shorter.width).toBeCloseTo(0.5)
  })

  it('keeps a locked ratio, and can shrink with a single arrow', () => {
    const smaller = resizeCropBy(crop, 0, -0.1, 1)
    expect(smaller.width).toBeCloseTo(0.4)
    expect(smaller.height).toBeCloseTo(0.4)
    const wider = resizeCropBy(crop, 0.1, 0, 2)
    expect(wider.width / wider.height).toBeCloseTo(2)
  })
})

describe('presetPixelRatio', () => {
  it('gives the exact pixel ratio, turned to the photo', () => {
    expect(presetPixelRatio('1:1', 1.5)).toBe(1)
    expect(presetPixelRatio('3:2', 1.5)).toBe(3 / 2)
    expect(presetPixelRatio('3:2', 2 / 3)).toBe(2 / 3)
  })

  it('has no exact ratio for free-form or original', () => {
    expect(presetPixelRatio('free', 1.5)).toBeNull()
    expect(presetPixelRatio('original', 1.5)).toBeNull()
  })
})
