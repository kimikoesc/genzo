import { describe, expect, it } from 'vitest'
import { DEFAULT_EDITS, type Edits } from '../../edits'
import type { FloatImage } from '../types'
import { luminance } from './color'
import { colorNoiseReduction, noiseReduction, sharpening } from './detail'

const edits = (changes: Partial<Edits>): Edits => ({ ...DEFAULT_EDITS, ...changes })

/** 40×40 image from a per-pixel [r, g, b] function. */
function makeImage(fill: (x: number, y: number) => [number, number, number]): FloatImage {
  const width = 40
  const height = 40
  const data = new Float32Array(width * height * 3)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) data.set(fill(x, y), (y * width + x) * 3)
  }
  return { data, width, height }
}

/** Repeatable "random" noise, so tests don't flake. */
const noise = (x: number, y: number) => (((x * 7919 + y * 104729) % 23) / 22 - 0.5) * 0.06

const red = (image: FloatImage, x: number, y: number) => image.data[(y * image.width + x) * 3]

/** Average squared distance of each pixel's value (red channel) from the left half's mean. */
function leftHalfVariance(image: FloatImage) {
  const values: number[] = []
  for (let y = 0; y < 40; y++) for (let x = 0; x < 18; x++) values.push(red(image, x, y))
  const mean = values.reduce((a, b) => a + b) / values.length
  return values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length
}

describe('detail stages', () => {
  it('do nothing at 0', () => {
    const image = makeImage((x, y) => [0.5 + noise(x, y), 0.4, 0.3])
    const before = image.data.slice()
    for (const stage of [noiseReduction, colorNoiseReduction, sharpening])
      stage(image, DEFAULT_EDITS)
    expect(image.data).toEqual(before)
  })
})

describe('noiseReduction', () => {
  // Noisy dark left half, bright right half: noise should go, the edge should stay.
  const noisyEdge = () =>
    makeImage((x, y) => {
      const v = (x < 20 ? 0.2 : 0.8) + noise(x, y)
      return [v, v, v]
    })

  it('smooths small speckles', () => {
    const image = noisyEdge()
    const before = leftHalfVariance(image)
    noiseReduction(image, edits({ noiseReduction: 100 }))
    expect(leftHalfVariance(image)).toBeLessThan(before / 2)
  })

  it('keeps a strong edge sharp', () => {
    const image = noisyEdge()
    noiseReduction(image, edits({ noiseReduction: 100 }))
    expect(red(image, 21, 10) - red(image, 18, 10)).toBeGreaterThan(0.5)
  })
})

describe('colorNoiseReduction', () => {
  it('evens out color speckles but keeps each pixel’s brightness', () => {
    // Gray with alternating reddish / bluish pixels.
    const image = makeImage((x, y) => ((x + y) % 2 ? [0.6, 0.5, 0.4] : [0.4, 0.5, 0.6]))
    const brightnessBefore = luminance(image.data[0], image.data[1], image.data[2])
    colorNoiseReduction(image, edits({ colorNoiseReduction: 100 }))
    const [r, g, b] = image.data.subarray(20 * 40 * 3 + 60, 20 * 40 * 3 + 63)
    expect(Math.abs(r - b)).toBeLessThan(0.05)
    expect(luminance(r, g, b)).toBeCloseTo(brightnessBefore, 2)
  })
})

describe('sharpening', () => {
  it('increases contrast across an edge', () => {
    const image = makeImage((x) => (x < 20 ? [0.3, 0.3, 0.3] : [0.7, 0.7, 0.7]))
    sharpening(image, edits({ sharpening: 100 }))
    expect(red(image, 19, 10)).toBeLessThan(0.3) // dark side gets darker at the edge
    expect(red(image, 20, 10)).toBeGreaterThan(0.7) // bright side gets brighter
    expect(red(image, 5, 10)).toBeCloseTo(0.3, 5) // flat areas are untouched
  })
})
