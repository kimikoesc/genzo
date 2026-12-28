/**
 * Lookup tables (LUTs): a tone function sampled once into an array, so each
 * pixel costs one array read instead of re-running the math. With ~2 million
 * pixels × 3 channels per render, this is what keeps sliders smooth.
 */

/** Number of samples. 1024 is smooth enough that interpolation hides the steps. */
const LUT_SIZE = 1024

/** Samples `fn` at evenly spaced points from 0 to 1. */
export function buildLut(fn: (x: number) => number): Float32Array {
  const lut = new Float32Array(LUT_SIZE)
  for (let i = 0; i < LUT_SIZE; i++) lut[i] = fn(i / (LUT_SIZE - 1))
  return lut
}

/** Reads the LUT at `x` (clamped to 0–1), blending the two nearest samples. */
export function lookup(lut: Float32Array, x: number): number {
  const position = Math.min(Math.max(x, 0), 1) * (LUT_SIZE - 1)
  const i = Math.floor(position)
  if (i >= LUT_SIZE - 1) return lut[LUT_SIZE - 1]
  const t = position - i
  return lut[i] + (lut[i + 1] - lut[i]) * t
}
