import type { PixelData } from './types'

/** How many pixels have each value (0–255), per channel. */
export interface Histogram {
  red: Uint32Array
  green: Uint32Array
  blue: Uint32Array
}

/** Counts every pixel's red, green and blue value. About 1 ms for an 800px draft. */
export function computeHistogram({ data }: PixelData): Histogram {
  const red = new Uint32Array(256)
  const green = new Uint32Array(256)
  const blue = new Uint32Array(256)
  for (let i = 0; i < data.length; i += 4) {
    red[data[i]]++
    green[data[i + 1]]++
    blue[data[i + 2]]++
  }
  return { red, green, blue }
}

/**
 * The histogram as SVG path data, one closed shape per channel, in a
 * 256 × `height` box. Heights are scaled to a tall-but-typical bar (the 98th
 * percentile), not the tallest: a few spikes, like a flat sky, a black border
 * or blown highlights, are cut off at the top instead of flattening the rest.
 */
export function histogramPaths(histogram: Histogram, height: number) {
  const channels = [histogram.red, histogram.green, histogram.blue]
  const bars = channels.flatMap((counts) => [...counts]).sort((a, b) => a - b)
  const peak = Math.max(1, bars[Math.floor(bars.length * 0.98)])
  const toPath = (counts: Uint32Array) => {
    let path = `M0 ${height}`
    for (let v = 0; v < 256; v++) {
      const y = height - (Math.min(counts[v], peak) / peak) * height
      path += `L${v} ${y.toFixed(1)}L${v + 1} ${y.toFixed(1)}`
    }
    return `${path}L256 ${height}Z`
  }
  return {
    red: toPath(histogram.red),
    green: toPath(histogram.green),
    blue: toPath(histogram.blue),
  }
}
