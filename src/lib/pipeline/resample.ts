import type { FloatImage } from './types'

/**
 * Float versions of resizing and crop/rotate. The browser's canvas only
 * stores 8 bits per channel, so RAW images (floats) can't go through it
 * without losing their extra detail. These do the same jobs in plain JS.
 */

/**
 * Shrinks an image so its longest side is at most `maxSize`, averaging each
 * block of source pixels into one output pixel (a "box filter", which avoids
 * the jagged look of just skipping pixels).
 */
export function scaleFloat(image: FloatImage, maxSize: number): FloatImage {
  const { data, width, height } = image
  const scale = maxSize / Math.max(width, height)
  if (scale >= 1) return image

  const outWidth = Math.max(1, Math.round(width * scale))
  const outHeight = Math.max(1, Math.round(height * scale))
  const out = new Float32Array(outWidth * outHeight * 3)

  for (let oy = 0; oy < outHeight; oy++) {
    const y0 = Math.floor((oy * height) / outHeight)
    const y1 = Math.max(y0 + 1, Math.floor(((oy + 1) * height) / outHeight))
    for (let ox = 0; ox < outWidth; ox++) {
      const x0 = Math.floor((ox * width) / outWidth)
      const x1 = Math.max(x0 + 1, Math.floor(((ox + 1) * width) / outWidth))
      let r = 0
      let g = 0
      let b = 0
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * width + x) * 3
          r += data[i]
          g += data[i + 1]
          b += data[i + 2]
        }
      }
      const count = (y1 - y0) * (x1 - x0)
      const o = (oy * outWidth + ox) * 3
      out[o] = r / count
      out[o + 1] = g / count
      out[o + 2] = b / count
    }
  }
  return { data: out, width: outWidth, height: outHeight }
}

/**
 * Reads the color at a fractional position by blending the 4 nearest pixels
 * (bilinear interpolation). Writes into `out` at index `o`; positions outside
 * the image stay black, like the empty corners of a rotated canvas.
 */
export function sampleBilinear(
  image: FloatImage,
  x: number,
  y: number,
  out: Float32Array,
  o: number,
) {
  const { data, width, height } = image
  // Pixel centers sit at .5, so shift to make integer coordinates hit them exactly.
  const px = x - 0.5
  const py = y - 0.5
  if (px < -0.5 || py < -0.5 || px > width - 0.5 || py > height - 0.5) return

  const x0 = Math.min(Math.max(Math.floor(px), 0), width - 1)
  const y0 = Math.min(Math.max(Math.floor(py), 0), height - 1)
  const x1 = Math.min(x0 + 1, width - 1)
  const y1 = Math.min(y0 + 1, height - 1)
  const tx = Math.min(Math.max(px - x0, 0), 1)
  const ty = Math.min(Math.max(py - y0, 0), 1)

  for (let c = 0; c < 3; c++) {
    const top = data[(y0 * width + x0) * 3 + c] * (1 - tx) + data[(y0 * width + x1) * 3 + c] * tx
    const bottom = data[(y1 * width + x0) * 3 + c] * (1 - tx) + data[(y1 * width + x1) * 3 + c] * tx
    out[o + c] = top * (1 - ty) + bottom * ty
  }
}
