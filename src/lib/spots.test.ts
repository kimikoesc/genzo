import { describe, expect, it } from 'vitest'
import type { Spot } from './edits'
import type { FloatImage } from './pipeline/types'
import { applySpots, findSource } from './spots'

const SIZE = 100

/** A gray float image whose value at each pixel comes from `value(x, y)`. */
function image(value: (x: number, y: number) => number): FloatImage {
  const data = new Float32Array(SIZE * SIZE * 3)
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++)
      data.fill(value(x, y), (y * SIZE + x) * 3, (y * SIZE + x) * 3 + 3)
  return { data, width: SIZE, height: SIZE }
}

const at = (img: FloatImage, x: number, y: number) => img.data[(y * SIZE + x) * 3]

/** A dark 6-pixel blemish centered on (30, 50). */
const isBlemish = (x: number, y: number) => Math.hypot(x - 30, y - 50) < 3

const spot = (changes: Partial<Spot>): Spot => ({
  id: 's',
  x: 0.3,
  y: 0.5,
  sourceX: 0.7,
  sourceY: 0.5,
  radius: 0.08,
  mode: 'heal',
  ...changes,
})

describe('applySpots', () => {
  it('returns the same image when there are no spots', () => {
    const flat = image(() => 0.5)
    expect(applySpots(flat, [])).toBe(flat)
  })

  it('clone copies the source exactly and leaves the original untouched', () => {
    const original = image((x, y) => (isBlemish(x, y) ? 0.1 : x < 50 ? 0.5 : 0.8))
    const out = applySpots(original, [spot({ mode: 'clone' })])
    expect(at(out, 30, 50)).toBeCloseTo(0.8, 5) // copied from the right half
    expect(at(out, 10, 10)).toBe(0.5) // outside the spot
    expect(at(original, 30, 50)).toBeCloseTo(0.1, 5) // input unchanged
  })

  it('heal removes a blemish and matches the surrounding brightness', () => {
    // Left half 0.5, right half 0.8 with fine stripes: healing should bring the
    // stripes over but at the left half's brightness.
    const original = image((x, y) =>
      isBlemish(x, y) ? 0.1 : x < 50 ? 0.5 : 0.8 + (x % 2 ? 0.02 : -0.02),
    )
    const out = applySpots(original, [spot({})])
    expect(at(out, 30, 50)).toBeCloseTo(0.5, 1)
    // Texture carried over: neighbors still differ by the stripes' step.
    expect(Math.abs(at(out, 30, 50) - at(out, 31, 50))).toBeCloseTo(0.04, 2)
  })

  it('works on 8-bit pixels, leaving alpha alone', () => {
    const data = new Uint8ClampedArray(SIZE * SIZE * 4).fill(255)
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++)
        if (isBlemish(x, y)) data.fill(0, (y * SIZE + x) * 4, (y * SIZE + x) * 4 + 3)
    const out = applySpots({ data, width: SIZE, height: SIZE }, [spot({})])
    expect(out.data[(50 * SIZE + 30) * 4]).toBe(255)
    expect(out.data[(50 * SIZE + 30) * 4 + 3]).toBe(255)
  })
})

describe('findSource', () => {
  it('picks a plain area, avoiding another blemish nearby', () => {
    // Target on a blemish at (30, 50). The right-hand candidate, (50, 50), holds a second blemish.
    const blemishes = (x: number, y: number) => isBlemish(x, y) || Math.hypot(x - 50, y - 50) < 3
    const img = image((x, y) => (blemishes(x, y) ? 0.1 : 0.5))
    const { sourceX, sourceY } = findSource(img, { x: 0.3, y: 0.5, radius: 0.08 })
    const distanceToSecond = Math.hypot(sourceX * SIZE - 50, sourceY * SIZE - 50)
    expect(distanceToSecond).toBeGreaterThan(8 + 3) // the source circle doesn't cover it
    expect(Math.hypot(sourceX * SIZE - 30, sourceY * SIZE - 50)).toBeGreaterThan(8) // not the target itself
  })

  it('keeps the source circle inside the photo', () => {
    const img = image(() => 0.5)
    const { sourceX, sourceY } = findSource(img, { x: 0.1, y: 0.1, radius: 0.05 })
    for (const v of [sourceX, sourceY]) {
      expect(v).toBeGreaterThanOrEqual(0.05)
      expect(v).toBeLessThanOrEqual(0.95)
    }
  })
})
