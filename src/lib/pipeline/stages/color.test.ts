import { describe, expect, it } from 'vitest'
import { DEFAULT_EDITS, type Edits } from '../../edits'
import type { FloatImage } from '../types'
import { color, luminance, skinWeight } from './color'

/** Runs the stage on one pixel and returns its new [r, g, b]. */
function run(pixel: number[], changes: Partial<Edits>): number[] {
  const image: FloatImage = { data: new Float32Array(pixel), width: 1, height: 1 }
  color(image, { ...DEFAULT_EDITS, ...changes })
  return Array.from(image.data)
}

/** Distance between the brightest and darkest channel: 0 for gray. */
const spread = ([r, g, b]: number[]) => Math.max(r, g, b) - Math.min(r, g, b)

const muted = [0.45, 0.5, 0.55] // dull blue-gray (not skin-like)
const vivid = [0.9, 0.2, 0.1] // strong red

describe('color', () => {
  it('leaves pixels unchanged with default edits', () => {
    expect(run(muted, {})).toEqual(Array.from(new Float32Array(muted)))
  })

  it('saturation -100 turns a pixel gray without changing its brightness', () => {
    const [r, g, b] = run(vivid, { saturation: -100 })
    expect(r).toBeCloseTo(g, 6)
    expect(g).toBeCloseTo(b, 6)
    expect(luminance(r, g, b)).toBeCloseTo(luminance(vivid[0], vivid[1], vivid[2]), 5)
  })

  it('saturation +100 makes colors stronger', () => {
    expect(spread(run(muted, { saturation: 100 }))).toBeGreaterThan(spread(muted))
  })

  it('vibrance boosts muted colors more than vivid ones', () => {
    const mutedGain = spread(run(muted, { vibrance: 100 })) / spread(muted)
    const vividGain = spread(run(vivid, { vibrance: 100 })) / spread(vivid)
    expect(mutedGain).toBeGreaterThan(vividGain)
  })

  it('never changes a gray pixel', () => {
    const [r, g, b] = run([0.5, 0.5, 0.5], { saturation: 100, vibrance: 100 })
    expect([r, g, b].every((v) => Math.abs(v - 0.5) < 1e-6)).toBe(true)
  })

  it('raising vibrance boosts skin tones less than other colors of the same saturation', () => {
    const skin = [0.8, 0.6, 0.45]
    const blue = [0.45, 0.6, 0.8]
    const skinGain = spread(run(skin, { vibrance: 100 })) / spread(skin)
    const blueGain = spread(run(blue, { vibrance: 100 })) / spread(blue)
    expect(skinGain).toBeGreaterThan(1)
    expect(skinGain).toBeLessThan(blueGain)
  })

  it('lowering vibrance mutes skin like any other color', () => {
    const skin = [0.8, 0.6, 0.45]
    const blue = [0.45, 0.6, 0.8]
    expect(spread(run(skin, { vibrance: -50 }))).toBeCloseTo(spread(run(blue, { vibrance: -50 })))
  })

  it('skinWeight is high for orange skin hues and 0 for other hues and grays', () => {
    expect(skinWeight(0.8, 0.6, 0.45)).toBeGreaterThan(0.9)
    expect(skinWeight(0.2, 0.4, 0.8)).toBe(0)
    expect(skinWeight(0.9, 0.1, 0.1)).toBe(0) // pure red
    expect(skinWeight(0.5, 0.5, 0.5)).toBe(0)
  })
})
