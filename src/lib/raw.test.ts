import { describe, expect, it } from 'vitest'
import { brightnessScale, cameraLook, toFloats } from './raw'

describe('toFloats', () => {
  it('maps 16-bit values to 0–1', () => {
    expect([...toFloats(new Uint16Array([0, 65535]), 1)]).toEqual([0, 1])
  })

  it('keeps values above white instead of clipping them', () => {
    const [quarter, full] = toFloats(new Uint16Array([16384, 65535]), 4)
    expect(quarter).toBeCloseTo(1, 3)
    expect(full).toBeCloseTo(4, 5) // two stops brighter than white, still distinct
  })
})

describe('brightnessScale', () => {
  it('scales the brightest channel to white, ignoring its brightest few pixels', () => {
    // 100 RGB pixels: red at 1/8 of full scale, green at 1/4, blue at 1/16;
    // one pixel's green is brighter still. That one is ignored, so green's 1/4 sets white.
    const values = new Uint16Array(300)
    for (let p = 0; p < 100; p++) values.set([8192, 16384, 4096], p * 3)
    values[1] = 40000
    expect(brightnessScale(values)).toBeCloseTo(65535 / 16384, 3)
  })

  it('never darkens, and brightens a near-black frame by at most 4 stops', () => {
    expect(brightnessScale(new Uint16Array(300).fill(65535))).toBe(1)
    expect(brightnessScale(new Uint16Array(300).fill(10))).toBe(16)
  })
})

describe('cameraLook', () => {
  const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b
  const tone = (y: number) => 0.73 * y ** 0.59

  it('keeps grays gray and black black, through the tone curve', () => {
    const [r, g, b, ...black] = cameraLook(new Float32Array([0.25, 0.25, 0.25, 0, 0, 0]))
    expect(r).toBeCloseTo(tone(0.25), 5)
    expect(g).toBeCloseTo(r, 5)
    expect(b).toBeCloseTo(r, 5)
    expect(black).toEqual([0, 0, 0])
  })

  it('softens color differences and tones brightness, above white too', () => {
    for (const [r, g, b] of [
      [0.4, 0.5, 0.2],
      [2, 2.4, 0.9],
    ]) {
      const [r2, g2, b2] = cameraLook(new Float32Array([r, g, b]))
      expect(luma(r2, g2, b2)).toBeCloseTo(tone(luma(r, g, b)), 5)
      expect(b2 / g2).toBeCloseTo((b / g) ** (1 / 2.2), 5)
    }
  })
})
