import { describe, expect, it } from 'vitest'
import { computeHistogram, histogramPaths } from './histogram'

const pixels = (rgba: number[]) => ({
  data: new Uint8ClampedArray(rgba),
  width: rgba.length / 4,
  height: 1,
})

describe('computeHistogram', () => {
  it('counts each channel separately and ignores alpha', () => {
    const histogram = computeHistogram(pixels([255, 0, 128, 7, 255, 0, 128, 7]))
    expect(histogram.red[255]).toBe(2)
    expect(histogram.green[0]).toBe(2)
    expect(histogram.blue[128]).toBe(2)
    expect(histogram.red.reduce((a, b) => a + b)).toBe(2)
  })
})

describe('histogramPaths', () => {
  it('cuts off rare spikes instead of letting them flatten the graph', () => {
    // 10 black pixels and 2 mid-gray ones: the gray bar still reaches the top.
    const rgba = [
      ...Array(10).fill([0, 0, 0, 255]).flat(),
      ...Array(2).fill([128, 128, 128, 255]).flat(),
    ]
    const { red } = histogramPaths(computeHistogram(pixels(rgba)), 100)
    expect(red).toContain('L128 0.0L129 0.0')
    expect(red).toMatch(/^M0 100L0 0\.0/) // the black spike is cut off at the top
  })
})
