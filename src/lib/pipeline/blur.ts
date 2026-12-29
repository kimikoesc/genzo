/**
 * Fast blur for a single-channel image (e.g. luminance).
 *
 * A box blur replaces each value with the average of its neighbors within
 * `radius`. Using a running sum (add the value entering the window, subtract
 * the one leaving) makes the cost independent of the radius. Blurring
 * horizontally then vertically gives a 2D blur, and doing that twice
 * smooths the box shape into something close to a Gaussian blur.
 */
export function boxBlur(
  values: Float32Array,
  width: number,
  height: number,
  radius: number,
): Float32Array {
  const temp = new Float32Array(values.length)
  const result = new Float32Array(values.length)
  blurRows(values, temp, width, height, radius)
  blurColumns(temp, result, width, height, radius)
  blurRows(result, temp, width, height, radius)
  blurColumns(temp, result, width, height, radius)
  return result
}

/** Index of the `i`th value along a line, repeating the edge value past either end. */
const clamp = (i: number, length: number) => (i < 0 ? 0 : i >= length ? length - 1 : i)

/** Horizontal pass: one running sum slides along each row. */
function blurRows(
  src: Float32Array,
  dst: Float32Array,
  width: number,
  height: number,
  radius: number,
) {
  const windowSize = radius * 2 + 1
  for (let y = 0; y < height; y++) {
    const row = y * width
    let sum = 0
    for (let k = -radius; k <= radius; k++) sum += src[row + clamp(k, width)]
    for (let x = 0; x < width; x++) {
      dst[row + x] = sum / windowSize
      sum += src[row + clamp(x + radius + 1, width)] - src[row + clamp(x - radius, width)]
    }
  }
}

/**
 * Vertical pass. Walking down one column at a time would jump a whole row
 * in memory on every step, which is slow; instead this keeps a running sum
 * per column and moves all of them down one row at a time.
 */
function blurColumns(
  src: Float32Array,
  dst: Float32Array,
  width: number,
  height: number,
  radius: number,
) {
  const windowSize = radius * 2 + 1
  const sums = new Float64Array(width)
  for (let k = -radius; k <= radius; k++) {
    const row = clamp(k, height) * width
    for (let x = 0; x < width; x++) sums[x] += src[row + x]
  }
  for (let y = 0; y < height; y++) {
    const out = y * width
    const entering = clamp(y + radius + 1, height) * width
    const leaving = clamp(y - radius, height) * width
    for (let x = 0; x < width; x++) {
      dst[out + x] = sums[x] / windowSize
      sums[x] += src[entering + x] - src[leaving + x]
    }
  }
}
