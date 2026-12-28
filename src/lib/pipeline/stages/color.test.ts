import { describe, expect, it } from 'vitest'
import { DEFAULT_EDITS, type Edits } from '../../edits'
import type { FloatImage } from '../types'
import { color, luminance } from './color'

/** Runs the stage on one pixel and returns its new [r, g, b]. */
function run(pixel: number[], changes: Partial<Edits>): number[] {
  const image: FloatImage = { data: new Float32Array(pixel), width: 1, height: 1 }
  color(image, { ...DEFAULT_EDITS, ...changes })
  return Array.from(image.data)
}

/** Distance between the brightest and darkest channel: 0 for gray. */
const spread = ([r, g, b]: number[]) => Math.max(r, g, b) - Math.min(r, g, b)

const muted = [0.55, 0.5, 0.45] // dull beige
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
})
