import { describe, expect, it } from 'vitest'
import { DEFAULT_EDITS, type CurvePoint } from '../edits'
import { createCurve, isIdentityCurve } from './curve'
import { toneCurve } from './stages/toneCurve'
import type { FloatImage } from './types'

const samples = Array.from({ length: 101 }, (_, i) => i / 100)

describe('createCurve', () => {
  it('is the identity for the default curve', () => {
    const f = createCurve(DEFAULT_EDITS.curves.rgb)
    for (const x of samples) expect(f(x)).toBeCloseTo(x, 6)
  })

  it('passes exactly through every point', () => {
    const points: CurvePoint[] = [
      { x: 0, y: 10 },
      { x: 64, y: 40 },
      { x: 192, y: 230 },
      { x: 255, y: 245 },
    ]
    const f = createCurve(points)
    for (const p of points) expect(f(p.x / 255)).toBeCloseTo(p.y / 255, 6)
  })

  it('never overshoots between points', () => {
    // A sharp step: a normal spline would bulge past 0 and 1 around it.
    const points: CurvePoint[] = [
      { x: 0, y: 0 },
      { x: 120, y: 0 },
      { x: 135, y: 255 },
      { x: 255, y: 255 },
    ]
    const f = createCurve(points)
    for (const x of samples) {
      expect(f(x)).toBeGreaterThanOrEqual(-1e-9)
      expect(f(x)).toBeLessThanOrEqual(1 + 1e-9)
    }
  })

  it('stays flat outside the first and last point', () => {
    const f = createCurve([
      { x: 30, y: 20 },
      { x: 220, y: 240 },
    ])
    expect(f(0)).toBeCloseTo(20 / 255)
    expect(f(1)).toBeCloseTo(240 / 255)
  })
})

describe('isIdentityCurve', () => {
  it('detects the default line only', () => {
    expect(isIdentityCurve(DEFAULT_EDITS.curves.rgb)).toBe(true)
    expect(
      isIdentityCurve([
        { x: 0, y: 0 },
        { x: 255, y: 250 },
      ]),
    ).toBe(false)
  })
})

describe('toneCurve stage', () => {
  const run = (pixel: number[], curves: typeof DEFAULT_EDITS.curves) => {
    const image: FloatImage = { data: new Float32Array(pixel), width: 1, height: 1 }
    toneCurve(image, { ...DEFAULT_EDITS, curves })
    return Array.from(image.data)
  }

  it('leaves pixels unchanged with default curves', () => {
    expect(run([0.2, 0.5, 0.8], DEFAULT_EDITS.curves)).toEqual(
      Array.from(new Float32Array([0.2, 0.5, 0.8])),
    )
  })

  it('a blue-only curve changes only the blue channel', () => {
    const lifted: CurvePoint[] = [
      { x: 0, y: 60 },
      { x: 255, y: 255 },
    ]
    const [r, g, b] = run([0.1, 0.1, 0.1], { ...DEFAULT_EDITS.curves, blue: lifted })
    expect(r).toBeCloseTo(0.1, 2)
    expect(g).toBeCloseTo(0.1, 2)
    expect(b).toBeGreaterThan(0.2)
  })
})
