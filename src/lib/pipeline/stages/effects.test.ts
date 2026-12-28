import { describe, expect, it } from 'vitest'
import { DEFAULT_EDITS, type Edits } from '../../edits'
import { boxBlur } from '../blur'
import type { FloatImage } from '../types'
import { clarity, grain, vignette } from './effects'

/** A width × height gray image; `fill` can vary the value per pixel. */
function makeImage(
  width: number,
  height: number,
  fill: (x: number) => number = () => 0.5,
): FloatImage {
  const data = new Float32Array(width * height * 3)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) data.fill(fill(x), (y * width + x) * 3, (y * width + x) * 3 + 3)
  }
  return { data, width, height }
}

const edits = (changes: Partial<Edits>): Edits => ({ ...DEFAULT_EDITS, ...changes })
const pixel = (image: FloatImage, x: number, y: number) => image.data[(y * image.width + x) * 3]

describe('boxBlur', () => {
  it('keeps a flat image flat', () => {
    const blurred = boxBlur(new Float32Array(100).fill(0.3), 10, 10, 2)
    blurred.forEach((v) => expect(v).toBeCloseTo(0.3, 6))
  })

  it('softens a hard edge', () => {
    const values = new Float32Array(20).map((_, i) => (i % 10 < 5 ? 0 : 1)) // 10×2, left dark
    const blurred = boxBlur(values, 10, 2, 2)
    expect(blurred[4]).toBeGreaterThan(0)
    expect(blurred[5]).toBeLessThan(1)
  })
})

describe('clarity', () => {
  it('does nothing to a flat image', () => {
    const image = makeImage(20, 20)
    clarity(image, edits({ clarity: 100 }))
    image.data.forEach((v) => expect(v).toBeCloseTo(0.5, 6))
  })

  it('positive clarity increases contrast across an edge', () => {
    const image = makeImage(200, 10, (x) => (x < 100 ? 0.4 : 0.6))
    clarity(image, edits({ clarity: 100 }))
    expect(pixel(image, 99, 5)).toBeLessThan(0.4)
    expect(pixel(image, 100, 5)).toBeGreaterThan(0.6)
  })
})

describe('vignette', () => {
  it('negative darkens corners and leaves the center alone', () => {
    const image = makeImage(21, 21)
    vignette(image, edits({ vignette: -100 }))
    expect(pixel(image, 10, 10)).toBeCloseTo(0.5, 6)
    expect(pixel(image, 0, 0)).toBeLessThan(0.2)
  })

  it('positive lightens corners', () => {
    const image = makeImage(21, 21)
    vignette(image, edits({ vignette: 100 }))
    expect(pixel(image, 0, 0)).toBeGreaterThan(0.8)
  })
})

describe('grain', () => {
  it('adds noise that is identical on every render', () => {
    const first = makeImage(30, 30)
    const second = makeImage(30, 30)
    grain(first, edits({ grain: 50 }))
    grain(second, edits({ grain: 50 }))
    expect(first.data).toEqual(second.data)
    expect(first.data.some((v) => Math.abs(v - 0.5) > 0.01)).toBe(true)
  })

  it('keeps the average brightness about the same', () => {
    const image = makeImage(100, 100)
    grain(image, edits({ grain: 100 }))
    const mean = image.data.reduce((a, b) => a + b) / image.data.length
    expect(mean).toBeCloseTo(0.5, 2)
  })
})
