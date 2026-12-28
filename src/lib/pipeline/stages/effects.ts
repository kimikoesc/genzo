import { boxBlur } from '../blur'
import type { Stage } from '../types'
import { luminance } from './color'

/**
 * Effects panel: clarity, vignette and grain. They run last, on the
 * finished colors, like in Lightroom.
 */

/** Clarity's blur radius as a share of the longer image side, so it looks the same at any size. */
const CLARITY_RADIUS = 0.01
const CLARITY_STRENGTH = 1

/**
 * Clarity = local contrast. Blurring the brightness gives each pixel's
 * "neighborhood average"; the difference from it is the local detail.
 * Adding detail back (positive) makes textures pop; removing it (negative)
 * softens them. Weighted toward midtones so highlights and shadows don't clip.
 */
export const clarity: Stage = (image, edits) => {
  if (!edits.clarity) return
  const { data, width, height } = image

  const lum = new Float32Array(width * height)
  for (let p = 0, i = 0; p < lum.length; p++, i += 3) {
    lum[p] = luminance(data[i], data[i + 1], data[i + 2])
  }

  const radius = Math.max(1, Math.round(Math.max(width, height) * CLARITY_RADIUS))
  const blurred = boxBlur(lum, width, height, radius)
  const amount = (edits.clarity / 100) * CLARITY_STRENGTH

  for (let p = 0, i = 0; p < lum.length; p++, i += 3) {
    const l = Math.min(Math.max(lum[p], 0), 1)
    const midtoneWeight = 1 - (2 * l - 1) ** 2 // 1 at mid-gray, 0 at black and white
    const delta = amount * (lum[p] - blurred[p]) * midtoneWeight
    // Same offset on all channels changes brightness without shifting the color.
    data[i] += delta
    data[i + 1] += delta
    data[i + 2] += delta
  }
}

/** Where the vignette starts: 0 = center, 1 = corner. */
const VIGNETTE_START = 0.4
const VIGNETTE_STRENGTH = 0.8

/**
 * Vignette: darkens (negative) or lightens (positive) the edges.
 * Strength grows smoothly from VIGNETTE_START out to the corners.
 */
export const vignette: Stage = (image, edits) => {
  if (!edits.vignette) return
  const { data, width, height } = image
  const amount = (edits.vignette / 100) * VIGNETTE_STRENGTH
  const centerX = (width - 1) / 2
  const centerY = (height - 1) / 2

  for (let y = 0; y < height; y++) {
    const dy = centerY ? (y - centerY) / centerY : 0
    for (let x = 0; x < width; x++) {
      // Distance from center, scaled so each corner is exactly 1 (an ellipse matching the frame).
      const dx = centerX ? (x - centerX) / centerX : 0
      const distance = Math.sqrt(dx * dx + dy * dy) / Math.SQRT2
      if (distance <= VIGNETTE_START) continue // the center is untouched
      const t = Math.min((distance - VIGNETTE_START) / (1 - VIGNETTE_START), 1)
      const strength = amount * t * t * (3 - 2 * t) // smoothstep: no visible ring where it starts

      const i = (y * width + x) * 3
      if (strength < 0) {
        // Toward black: scale all channels down.
        const scale = 1 + strength
        data[i] *= scale
        data[i + 1] *= scale
        data[i + 2] *= scale
      } else {
        // Toward white: move each channel part of the way to 1.
        data[i] += (1 - data[i]) * strength
        data[i + 1] += (1 - data[i + 1]) * strength
        data[i + 2] += (1 - data[i + 2]) * strength
      }
    }
  }
}

const GRAIN_STRENGTH = 0.15

/**
 * Small, fast pseudo-random generator (mulberry32). Unlike Math.random it
 * can be seeded, so the grain pattern is identical on every render; otherwise
 * the noise would "boil" each time any slider moved.
 */
function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Grain: film-like brightness noise, the same offset on all three channels. */
export const grain: Stage = (image, edits) => {
  if (!edits.grain) return
  const random = seededRandom(1234)
  const amount = (edits.grain / 100) * GRAIN_STRENGTH
  const { data } = image
  for (let i = 0; i < data.length; i += 3) {
    const noise = (random() * 2 - 1) * amount
    data[i] += noise
    data[i + 1] += noise
    data[i + 2] += noise
  }
}
