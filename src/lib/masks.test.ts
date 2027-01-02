import { describe, expect, it } from 'vitest'
import {
  DEFAULT_EDITS,
  NO_LOCAL_ADJUSTMENTS,
  type BrushStroke,
  type Edits,
  type Mask,
} from './edits'
import { FULL_CROP } from './geometry'
import { masks, rasterizeMask } from './masks'
import type { FloatImage } from './pipeline/types'

const none = { crop: FULL_CROP, rotation: 0 as const, straighten: 0 }
const SIZE = 100

const dot = (changes: Partial<BrushStroke> = {}): BrushStroke => ({
  points: [{ x: 0.5, y: 0.5 }],
  radius: 0.1,
  feather: 0.5,
  erase: false,
  ...changes,
})

const at = (alpha: Float32Array, x: number, y: number) => alpha[y * SIZE + x]

describe('rasterizeMask', () => {
  it('draws a dot: solid in the middle, soft at the edge, nothing outside', () => {
    const { alpha, bounds } = rasterizeMask([dot()], SIZE, SIZE, none)
    expect(at(alpha, 50, 50)).toBe(1)
    expect(at(alpha, 57, 50)).toBeGreaterThan(0) // in the feathered edge (radius 10, solid 5)
    expect(at(alpha, 57, 50)).toBeLessThan(1)
    expect(at(alpha, 62, 50)).toBe(0)
    expect(bounds).toEqual({ x0: 40, y0: 40, x1: 60, y1: 60 })
  })

  it('draws a line between points, and erasing cuts it', () => {
    const line = dot({
      points: [
        { x: 0.2, y: 0.5 },
        { x: 0.8, y: 0.5 },
      ],
      feather: 0,
    })
    const eraser = dot({ points: [{ x: 0.5, y: 0.5 }], radius: 0.05, feather: 0, erase: true })
    const { alpha } = rasterizeMask([line, eraser], SIZE, SIZE, none)
    expect(at(alpha, 30, 50)).toBe(1)
    expect(at(alpha, 70, 52)).toBe(1)
    expect(at(alpha, 50, 50)).toBe(0) // erased
    expect(at(alpha, 50, 30)).toBe(0) // off the line
  })

  it('follows the photo when it is rotated', () => {
    // Top-left on the original lands top-right after a quarter turn.
    const corner = dot({ points: [{ x: 0.1, y: 0.1 }], feather: 0 })
    const { alpha } = rasterizeMask([corner], SIZE, SIZE, { ...none, rotation: 90 })
    expect(at(alpha, 90, 10)).toBe(1)
    expect(at(alpha, 10, 10)).toBe(0)
  })
})

describe('masks stage', () => {
  const gray = (): FloatImage => ({
    data: new Float32Array(SIZE * SIZE * 3).fill(0.3),
    width: SIZE,
    height: SIZE,
  })
  const withMask = (mask: Partial<Mask>): Edits => ({
    ...DEFAULT_EDITS,
    masks: [
      {
        id: 'm',
        strokes: [dot({ feather: 0 })],
        adjustments: { ...NO_LOCAL_ADJUSTMENTS, exposure: 1 },
        ...mask,
      },
    ],
  })

  it('brightens inside the mask only', () => {
    const image = gray()
    masks(image, withMask({}))
    expect(image.data[(50 * SIZE + 50) * 3]).toBeCloseTo(0.3 * 2 ** (1 / 2.2), 4)
    expect(image.data[(10 * SIZE + 10) * 3]).toBeCloseTo(0.3, 6)
  })

  it('does nothing for a mask without adjustments', () => {
    const image = gray()
    masks(image, withMask({ adjustments: NO_LOCAL_ADJUSTMENTS }))
    expect(image.data.every((v) => v === Math.fround(0.3))).toBe(true)
  })
})

describe('Match lighting', () => {
  it('lifts a soft shadow to the reference, keeping texture', () => {
    // Lit 0.6 with fine stripes. A cool shadow darkens x 35–65 to about half,
    // fading out over 10 pixels on each side, like a real cast shadow.
    const shade = (x: number) => Math.max(0, Math.min(1, (25 - Math.abs(x - 50)) / 10))
    const data = new Float32Array(SIZE * SIZE * 3)
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const texture = 0.6 + (x % 2 ? 0.03 : -0.03)
        const s = shade(x)
        data.set(
          [texture * (1 - 0.5 * s), texture * (1 - 0.45 * s), texture * (1 - 0.35 * s)],
          (y * SIZE + x) * 3,
        )
      }
    const image: FloatImage = { data, width: SIZE, height: SIZE }
    const edits: Edits = {
      ...DEFAULT_EDITS,
      masks: [
        {
          id: 'm',
          strokes: [
            dot({
              points: [
                { x: 0.5, y: 0.2 },
                { x: 0.5, y: 0.8 },
              ],
              radius: 0.3,
              feather: 0.2,
            }),
          ],
          adjustments: { ...NO_LOCAL_ADJUSTMENTS, lighting: 100 },
          reference: { x: 0.1, y: 0.5, radius: 0.05 },
        },
      ],
    }
    masks(image, edits)
    const pixel = (x: number) => [0, 1, 2].map((c) => image.data[(50 * SIZE + x) * 3 + c])
    // Core and edge of the shadow both come back to the lit color, neutral like it.
    for (const x of [50, 30]) {
      // the core, and the middle of the soft edge
      const [r, g, b] = pixel(x)
      expect((r + pixel(x + 1)[0]) / 2).toBeCloseTo(0.6, 1)
      expect(b / r).toBeCloseTo(1, 1)
      expect(g / r).toBeCloseTo(1, 1)
    }
    // Texture kept: neighbors still differ by about the stripes' step.
    expect(Math.abs(pixel(50)[0] - pixel(51)[0])).toBeGreaterThan(0.04)
    // Outside the mask: untouched.
    expect(pixel(2)[0]).toBeCloseTo(0.57, 5) // x = 2: an even column, 0.6 - 0.03
  })
})
