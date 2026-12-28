import type { Edits } from '../edits'
import { color } from './stages/color'
import { hsl } from './stages/hsl'
import { light } from './stages/light'
import { toneCurve } from './stages/toneCurve'
import { whiteBalance } from './stages/whiteBalance'
import type { FloatImage, PixelData, Stage } from './types'

/**
 * The adjustment stages, run in this order (same order as Lightroom).
 * Order matters: e.g. white balance must come before saturation changes.
 * Crop and rotate are not here: they run earlier, while drawing to the canvas.
 * Each later step adds its stage to this list.
 */
const STAGES: Stage[] = [
  whiteBalance,
  light,
  toneCurve,
  color,
  hsl,
  // clarity, vignette, grain (step 12)
]

/** Converts 8-bit RGBA to 0–1 float RGB. Alpha is dropped: photos are opaque. */
export function toFloatImage({ data, width, height }: PixelData): FloatImage {
  const out = new Float32Array(width * height * 3)
  for (let src = 0, dst = 0; src < data.length; src += 4, dst += 3) {
    out[dst] = data[src] / 255
    out[dst + 1] = data[src + 1] / 255
    out[dst + 2] = data[src + 2] / 255
  }
  return { data: out, width, height }
}

/** Converts 0–1 float RGB back to 8-bit RGBA. Uint8ClampedArray clamps out-of-range values. */
export function toPixelData({ data, width, height }: FloatImage): PixelData {
  const out = new Uint8ClampedArray(width * height * 4)
  for (let src = 0, dst = 0; src < data.length; src += 3, dst += 4) {
    out[dst] = Math.round(data[src] * 255)
    out[dst + 1] = Math.round(data[src + 1] * 255)
    out[dst + 2] = Math.round(data[src + 2] * 255)
    out[dst + 3] = 255
  }
  return { data: out, width, height }
}

/**
 * Applies all edits to a copy of the source pixels. The source is never changed,
 * so the same original can be re-rendered on every slider move.
 */
export function applyEdits(source: PixelData, edits: Edits): PixelData {
  const image = toFloatImage(source)
  for (const stage of STAGES) stage(image, edits)
  return toPixelData(image)
}
