import { describe, expect, it } from 'vitest'
import { brightnessScale, toFloats } from './raw'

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
