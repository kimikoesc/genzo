import type { Edits } from '../edits'
import { color } from './stages/color'
import { colorNoiseReduction, noiseReduction, sharpening } from './stages/detail'
import { clarity, grain, vignette } from './stages/effects'
import { hsl } from './stages/hsl'
import { light } from './stages/light'
import { toneCurve } from './stages/toneCurve'
import { whiteBalance } from './stages/whiteBalance'
import { masks } from '../masks'
import {
  isFloatImage,
  type FloatImage,
  type PixelData,
  type SourceImage,
  type Stage,
} from './types'

/**
 * The adjustment stages, run in this order (same order as Lightroom).
 * Order matters: e.g. white balance must come before saturation changes.
 * Crop and rotate are not here: they run earlier, while drawing to the canvas.
 */
export const STAGES: Stage[] = [
  whiteBalance,
  light,
  toneCurve,
  noiseReduction, // before color and contrast changes make the noise stronger
  colorNoiseReduction,
  color,
  hsl,
  clarity,
  sharpening, // after the look is set, but before grain, which shouldn't be sharpened
  masks, // local adjustments on top of the global look (see lib/masks.ts)
  vignette,
  grain,
]

/**
 * The first stages are "per channel": each output channel depends only on the
 * same input channel (red in → red out). The input is 8-bit, so each channel
 * has only 256 possible values. Running these stages once on a 256-step ramp
 * gives their exact combined result for every possible input, so the image
 * needs one table lookup per channel instead of a full pass per stage.
 */
const PER_CHANNEL_STAGES = 3 // whiteBalance, light, toneCurve
const PER_PIXEL_STAGES = STAGES.slice(PER_CHANNEL_STAGES)

/**
 * Builds the combined lookup table for the per-channel stages.
 * table[value * 3 + channel] = the float result for that 8-bit input value.
 */
function channelTable(edits: Edits): Float32Array {
  const ramp: FloatImage = { data: new Float32Array(256 * 3), width: 256, height: 1 }
  for (let i = 0; i < ramp.data.length; i++) ramp.data[i] = Math.floor(i / 3) / 255
  for (const stage of STAGES.slice(0, PER_CHANNEL_STAGES)) stage(ramp, edits)
  return ramp.data
}

/**
 * Converts 8-bit RGBA to 0–1 float RGB. Alpha is dropped: photos are opaque.
 * With a `table` (see channelTable), the per-channel stages are applied in the same pass.
 */
export function toFloatImage({ data, width, height }: PixelData, table?: Float32Array): FloatImage {
  const out = new Float32Array(width * height * 3)
  for (let src = 0, dst = 0; src < data.length; src += 4, dst += 3) {
    if (table) {
      out[dst] = table[data[src] * 3]
      out[dst + 1] = table[data[src + 1] * 3 + 1]
      out[dst + 2] = table[data[src + 2] * 3 + 2]
    } else {
      out[dst] = data[src] / 255
      out[dst + 1] = data[src + 1] / 255
      out[dst + 2] = data[src + 2] / 255
    }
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
export function applyEdits(source: SourceImage, edits: Edits): PixelData {
  if (isFloatImage(source)) {
    // RAW: values aren't limited to 256 steps, so the lookup-table shortcut
    // doesn't apply; every stage runs on a copy of the floats.
    const image: FloatImage = {
      data: source.data.slice(),
      width: source.width,
      height: source.height,
    }
    for (const stage of STAGES) stage(image, edits)
    return toPixelData(image)
  }
  const image = toFloatImage(source, channelTable(edits))
  for (const stage of PER_PIXEL_STAGES) stage(image, edits)
  return toPixelData(image)
}
