import type { Edits } from '../edits'

/**
 * 8-bit RGBA pixels, the format canvas uses. The browser's ImageData matches
 * this shape, but using a plain interface lets the pipeline run in unit tests
 * (Node has no ImageData).
 */
export interface PixelData {
  data: Uint8ClampedArray<ArrayBuffer>
  width: number
  height: number
}

/**
 * The working format inside the pipeline: RGB channels as floats from 0 to 1,
 * stored one after another (r, g, b, r, g, b...). Floats avoid rounding errors
 * between stages and let values go briefly above 1 before being clamped.
 */
export interface FloatImage {
  data: Float32Array
  width: number
  height: number
}

/**
 * One adjustment step (white balance, light, curve...). It changes the image
 * in place, so stages can be chained without copying the pixels each time.
 */
export type Stage = (image: FloatImage, edits: Edits) => void

/**
 * What the editor renders from: 8-bit pixels (JPEG, PNG...) or 0–1 floats
 * (RAW files, which carry more than 8 bits of detail per channel). Keeping RAW
 * as floats until the very end preserves shadow and highlight detail.
 */
export type SourceImage = PixelData | FloatImage

export function isFloatImage(image: SourceImage): image is FloatImage {
  return image.data instanceof Float32Array
}
