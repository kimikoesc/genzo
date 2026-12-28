import { describe, expect, it } from 'vitest'
import { DEFAULT_EDITS, type Edits, type HslAdjustment, type HslBand } from '../../edits'
import { hslToRgb, rgbToHsl } from '../colorSpace'
import type { FloatImage } from '../types'
import { bandWeights, hsl } from './hsl'

/** Edits with one band changed. */
function withBand(band: HslBand, change: Partial<HslAdjustment>): Edits {
  return {
    ...DEFAULT_EDITS,
    hsl: { ...DEFAULT_EDITS.hsl, [band]: { ...DEFAULT_EDITS.hsl[band], ...change } },
  }
}

function run(pixel: number[], edits: Edits): number[] {
  const image: FloatImage = { data: new Float32Array(pixel), width: 1, height: 1 }
  hsl(image, edits)
  return Array.from(image.data)
}

const red = [0.8, 0.1, 0.1]
const blue = [0.1, 0.2, 0.8]

describe('rgbToHsl / hslToRgb', () => {
  it('round-trips colors', () => {
    const hslValue = [0, 0, 0]
    const rgbValue = [0, 0, 0]
    for (const color of [red, blue, [0.3, 0.7, 0.2], [0.5, 0.5, 0.5], [1, 1, 0]]) {
      rgbToHsl(color[0], color[1], color[2], hslValue)
      hslToRgb(hslValue[0], hslValue[1], hslValue[2], rgbValue)
      rgbValue.forEach((v, i) => expect(v).toBeCloseTo(color[i], 6))
    }
  })
})

describe('bandWeights', () => {
  it('gives full weight at a band center', () => {
    expect(bandWeights(120)[3]).toBe(1) // green
  })

  it('blends neighbors in between, always adding up to 1', () => {
    const weights = bandWeights(40) // between orange (30°) and yellow (60°)
    expect(weights[1]).toBeCloseTo(2 / 3)
    expect(weights[2]).toBeCloseTo(1 / 3)
    for (let hue = 0; hue < 360; hue += 7) {
      expect(bandWeights(hue).reduce((a, b) => a + b)).toBeCloseTo(1)
    }
  })

  it('wraps from magenta back to red', () => {
    const weights = bandWeights(330)
    expect(weights[7]).toBeCloseTo(0.5) // magenta
    expect(weights[0]).toBeCloseTo(0.5) // red
  })
})

describe('hsl stage', () => {
  it('leaves pixels unchanged with default edits', () => {
    expect(run(red, DEFAULT_EDITS)).toEqual(Array.from(new Float32Array(red)))
  })

  it('red saturation -100 desaturates red but not blue', () => {
    const edits = withBand('red', { saturation: -100 })
    const [r, g, b] = run(red, edits)
    expect(r - g).toBeLessThan(0.05)
    expect(r - b).toBeLessThan(0.05)
    run(blue, edits).forEach((v, i) => expect(v).toBeCloseTo(blue[i], 6))
  })

  it('red hue +100 shifts red toward orange', () => {
    const [, g] = run(red, withBand('red', { hue: 100 }))
    expect(g).toBeGreaterThan(red[1])
  })

  it('blue luminance -100 darkens blue', () => {
    const before = run(blue, DEFAULT_EDITS)
    const after = run(blue, withBand('blue', { luminance: -100 }))
    expect(after.reduce((a, b) => a + b)).toBeLessThan(before.reduce((a, b) => a + b))
  })

  it('never changes gray pixels', () => {
    const edits = withBand('red', { hue: 100, saturation: 100, luminance: 100 })
    run([0.5, 0.5, 0.5], edits).forEach((v) => expect(v).toBe(0.5))
  })
})
