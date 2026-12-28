import { describe, expect, it } from 'vitest'
import { DEFAULT_EDITS, type Edits } from '../../edits'
import type { FloatImage } from '../types'
import { whiteBalance } from './whiteBalance'

/** Runs the stage on a single mid-gray pixel and returns its [r, g, b]. */
function gray(changes: Partial<Edits>): number[] {
  const image: FloatImage = { data: new Float32Array([0.5, 0.5, 0.5]), width: 1, height: 1 }
  whiteBalance(image, { ...DEFAULT_EDITS, ...changes })
  return Array.from(image.data)
}

describe('whiteBalance', () => {
  it('leaves pixels unchanged with default edits', () => {
    expect(gray({})).toEqual([0.5, 0.5, 0.5])
  })

  it('warm temperature adds red and removes blue', () => {
    const [r, g, b] = gray({ temperature: 50 })
    expect(r).toBeGreaterThan(0.5)
    expect(g).toBe(0.5)
    expect(b).toBeLessThan(0.5)
  })

  it('cool temperature adds blue and removes red', () => {
    const [r, , b] = gray({ temperature: -50 })
    expect(r).toBeLessThan(0.5)
    expect(b).toBeGreaterThan(0.5)
  })

  it('positive tint removes green (magenta), negative tint adds green', () => {
    expect(gray({ tint: 50 })[1]).toBeLessThan(0.5)
    expect(gray({ tint: -50 })[1]).toBeGreaterThan(0.5)
  })
})
