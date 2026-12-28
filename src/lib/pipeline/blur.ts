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
  let current = values
  const temp = new Float32Array(values.length)
  const result = new Float32Array(values.length)

  for (let pass = 0; pass < 2; pass++) {
    // Rows: each line starts at y * width, neighbors are 1 apart.
    for (let y = 0; y < height; y++) blurLine(current, temp, y * width, 1, width, radius)
    // Columns: each line starts at x, neighbors are one row (width) apart.
    for (let x = 0; x < width; x++) blurLine(temp, result, x, width, height, radius)
    current = result
  }
  return result
}

/** Blurs one row or column. Pixels past the edge repeat the edge value. */
function blurLine(
  src: Float32Array,
  dst: Float32Array,
  start: number,
  stride: number,
  length: number,
  radius: number,
): void {
  const at = (i: number) => src[start + Math.min(Math.max(i, 0), length - 1) * stride]
  const windowSize = radius * 2 + 1

  let sum = 0
  for (let k = -radius; k <= radius; k++) sum += at(k)

  for (let i = 0; i < length; i++) {
    dst[start + i * stride] = sum / windowSize
    sum += at(i + radius + 1) - at(i - radius) // slide the window one step
  }
}
