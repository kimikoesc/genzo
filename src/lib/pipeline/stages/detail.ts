import { boxBlur } from '../blur'
import type { FloatImage, Stage } from '../types'
import { luminance } from './color'

/**
 * Detail panel: sharpening and noise reduction. Like clarity, each one
 * compares the image with a blurred copy of itself; they differ in how big
 * the blur is and what they do with the difference.
 *
 * Radii are a share of the longer side, so the preview (~1600 px) and the
 * full-size export look alike. The minimum of 1 px means small previews get
 * slightly stronger detail effects than the export.
 */
const radiusFor = ({ width, height }: FloatImage, share: number) =>
  Math.max(1, Math.round(Math.max(width, height) * share))

const SHARPEN_RADIUS = 0.0004 // ~2.5 px on a 6000 px photo: fine detail only
const SHARPEN_STRENGTH = 1.5
const NOISE_RADIUS = 0.0004
/** Brightness differences smaller than this count as noise; bigger ones are edges to keep. */
const NOISE_THRESHOLD = 0.03
const COLOR_NOISE_RADIUS = 0.0015 // color blotches are larger than brightness noise

/** Each pixel's brightness, and a blurred copy of it. */
function brightness(image: FloatImage, radius: number) {
  const { data, width, height } = image
  const lum = new Float32Array(width * height)
  for (let p = 0, i = 0; p < lum.length; p++, i += 3) {
    lum[p] = luminance(data[i], data[i + 1], data[i + 2])
  }
  return { lum, blurred: boxBlur(lum, width, height, radius) }
}

/** Adds the same amount to all three channels: changes brightness, keeps the color. */
function shiftBrightness(data: Float32Array, p: number, delta: number) {
  data[p * 3] += delta
  data[p * 3 + 1] += delta
  data[p * 3 + 2] += delta
}

/**
 * Luminance noise reduction: pulls each pixel toward its neighborhood
 * average, but only where it differs a little from it (grainy noise), not
 * where it differs a lot (a real edge). That keeps outlines crisp.
 */
export const noiseReduction: Stage = (image, edits) => {
  if (!edits.noiseReduction) return
  const { lum, blurred } = brightness(image, radiusFor(image, NOISE_RADIUS))
  const amount = edits.noiseReduction / 100
  for (let p = 0; p < lum.length; p++) {
    const difference = blurred[p] - lum[p]
    // 1 for a tiny difference, falling toward 0 past the threshold (a cheap bell curve).
    const q = (difference / NOISE_THRESHOLD) ** 2
    const noiseLikeness = 1 / (1 + q * q)
    shiftBrightness(image.data, p, amount * noiseLikeness * difference)
  }
}

/**
 * Color noise reduction: blurs only the color (each channel minus the
 * brightness), then puts the original brightness back. Colored speckles
 * melt away while detail, which lives in the brightness, stays sharp.
 */
export const colorNoiseReduction: Stage = (image, edits) => {
  if (!edits.colorNoiseReduction) return
  const { data, width, height } = image
  const count = width * height
  const red = new Float32Array(count) // red minus brightness
  const blue = new Float32Array(count) // blue minus brightness
  const lum = new Float32Array(count)
  for (let p = 0, i = 0; p < count; p++, i += 3) {
    lum[p] = luminance(data[i], data[i + 1], data[i + 2])
    red[p] = data[i] - lum[p]
    blue[p] = data[i + 2] - lum[p]
  }
  const radius = radiusFor(image, COLOR_NOISE_RADIUS)
  const smoothRed = boxBlur(red, width, height, radius)
  const smoothBlue = boxBlur(blue, width, height, radius)
  const amount = edits.colorNoiseReduction / 100

  for (let p = 0, i = 0; p < count; p++, i += 3) {
    const r = lum[p] + red[p] + amount * (smoothRed[p] - red[p])
    const b = lum[p] + blue[p] + amount * (smoothBlue[p] - blue[p])
    // Green follows from brightness = 0.2126 r + 0.7152 g + 0.0722 b.
    data[i] = r
    data[i + 1] = (lum[p] - 0.2126 * r - 0.0722 * b) / 0.7152
    data[i + 2] = b
  }
}

/**
 * Sharpening (an "unsharp mask"): the difference between the image and a
 * slightly blurred copy is the fine detail; adding more of it makes edges
 * crisper. Done on brightness only, so edges don't get colored halos.
 */
export const sharpening: Stage = (image, edits) => {
  if (!edits.sharpening) return
  const { lum, blurred } = brightness(image, radiusFor(image, SHARPEN_RADIUS))
  const amount = (edits.sharpening / 100) * SHARPEN_STRENGTH
  for (let p = 0; p < lum.length; p++)
    shiftBrightness(image.data, p, amount * (lum[p] - blurred[p]))
}
