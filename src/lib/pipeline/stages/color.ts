import type { Stage } from '../types'

/**
 * Brightness of a color as the eye sees it (Rec. 709 weights): green looks
 * brightest, blue darkest. Saturation changes keep this value fixed, so making
 * a photo more or less colorful doesn't also make it lighter or darker.
 */
export function luminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/**
 * Color panel: vibrance and saturation.
 *
 * Both work the same way: move each channel away from (or toward) the pixel's
 * gray value. factor > 1 = more colorful, 0 = fully gray.
 * - Saturation applies the same factor to every pixel.
 * - Vibrance scales the factor by how dull the pixel already is, so muted
 *   colors get a strong boost and already-vivid colors barely change.
 *   Raising vibrance also spares skin tones (see skinWeight), so faces don't
 *   turn orange.
 */
/** Hue of typical skin tones, in degrees (orange), and how far either side counts as skin. */
const SKIN_HUE = 25
const SKIN_HUE_RANGE = 20
/** Share of the vibrance boost that skin tones lose (0 = no protection, 1 = untouched). */
const SKIN_PROTECTION = 0.75

/**
 * How much a color looks like skin: 1 at the typical skin hue, falling to 0
 * outside ±SKIN_HUE_RANGE. Skin is always red > green > blue; in that case the
 * hue (0–60°) is a simple ratio, so no full RGB → HSL conversion is needed.
 */
export function skinWeight(r: number, g: number, b: number): number {
  if (!(r > g && g >= b)) return 0
  const hue = (60 * (g - b)) / (r - b)
  const d = (hue - SKIN_HUE) / SKIN_HUE_RANGE
  return Math.max(0, 1 - d * d)
}

export const color: Stage = (image, edits) => {
  const { vibrance, saturation } = edits
  if (!vibrance && !saturation) return

  const saturationFactor = 1 + saturation / 100
  const vibranceAmount = vibrance / 100

  const { data } = image
  for (let i = 0; i < data.length; i += 3) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]

    // How colorful the pixel is now: 0 = gray, 1 = fully saturated.
    const currentSaturation = Math.max(r, g, b) - Math.min(r, g, b)
    // Only a boost is limited on skin; reducing vibrance applies everywhere.
    const skin = vibranceAmount > 0 ? SKIN_PROTECTION * skinWeight(r, g, b) : 0
    const vibranceFactor = 1 + vibranceAmount * (1 - skin) * (1 - Math.min(currentSaturation, 1))
    const factor = Math.max(0, saturationFactor * vibranceFactor)

    const gray = luminance(r, g, b)
    data[i] = gray + (r - gray) * factor
    data[i + 1] = gray + (g - gray) * factor
    data[i + 2] = gray + (b - gray) * factor
  }
}
