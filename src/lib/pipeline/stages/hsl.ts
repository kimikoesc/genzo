import { HSL_BANDS, type Edits } from '../../edits'
import { hslToRgb, rgbToHsl } from '../colorSpace'
import type { Stage } from '../types'

/** Center hue (degrees) of each band, in the same order as HSL_BANDS. */
export const BAND_HUES = [0, 30, 60, 120, 180, 240, 270, 300]

/** Slider ±100 limits: hue rotates up to ±30°, lightness moves up to ±0.25. */
const MAX_HUE_SHIFT = 30
const MAX_LIGHTNESS_SHIFT = 0.25

/**
 * Pixels with less color difference (max - min channel) than this get a weaker
 * effect, fading to none for pure gray. Gray has no real hue, so without this
 * a "red" adjustment would also hit white walls and black shadows.
 */
const FULL_EFFECT_CHROMA = 0.2

/**
 * For each whole degree of hue (0–359), how much each band applies.
 * A hue between two band centers blends them by distance: 40° is between
 * orange (30°) and yellow (60°), so it gets 2/3 orange + 1/3 yellow.
 * Exported for unit tests.
 */
export function bandWeights(hue: number): number[] {
  const weights = new Array(BAND_HUES.length).fill(0)
  for (let i = 0; i < BAND_HUES.length; i++) {
    const start = BAND_HUES[i]
    const next = (i + 1) % BAND_HUES.length
    const end = next === 0 ? 360 : BAND_HUES[next] // magenta (300°) wraps around to red (360°)
    if (hue >= start && hue < end) {
      const t = (hue - start) / (end - start)
      weights[i] = 1 - t
      weights[next] = t
    }
  }
  return weights
}

/**
 * Precomputes, for every whole degree of hue, the blended hue shift,
 * saturation factor and lightness shift. Per pixel this becomes 3 array reads.
 */
function buildHueTables(edits: Edits) {
  const hueShift = new Float32Array(360)
  const saturationFactor = new Float32Array(360)
  const lightnessShift = new Float32Array(360)

  for (let degree = 0; degree < 360; degree++) {
    const weights = bandWeights(degree)
    let hue = 0
    let saturation = 0
    let luminance = 0
    HSL_BANDS.forEach((band, i) => {
      hue += weights[i] * edits.hsl[band].hue
      saturation += weights[i] * edits.hsl[band].saturation
      luminance += weights[i] * edits.hsl[band].luminance
    })
    hueShift[degree] = (hue / 100) * MAX_HUE_SHIFT
    saturationFactor[degree] = 1 + saturation / 100
    lightnessShift[degree] = (luminance / 100) * MAX_LIGHTNESS_SHIFT
  }
  return { hueShift, saturationFactor, lightnessShift }
}

const isNeutral = (edits: Edits) =>
  HSL_BANDS.every((band) => {
    const { hue, saturation, luminance } = edits.hsl[band]
    return !hue && !saturation && !luminance
  })

/** HSL panel: adjust hue, saturation and luminance of 8 color ranges separately. */
export const hsl: Stage = (image, edits) => {
  if (isNeutral(edits)) return

  const { hueShift, saturationFactor, lightnessShift } = buildHueTables(edits)
  const hslValue = [0, 0, 0] // reused for every pixel
  const rgbValue = [0, 0, 0]
  const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1)

  const { data } = image
  for (let i = 0; i < data.length; i += 3) {
    const r = clamp01(data[i])
    const g = clamp01(data[i + 1])
    const b = clamp01(data[i + 2])

    const chroma = Math.max(r, g, b) - Math.min(r, g, b)
    const strength = Math.min(chroma / FULL_EFFECT_CHROMA, 1)
    if (strength === 0) continue // gray pixel: nothing to adjust

    rgbToHsl(r, g, b, hslValue)
    const degree = Math.floor(hslValue[0]) % 360

    // Blend each adjustment by `strength`, so weak colors only get part of the effect.
    const newHue = (hslValue[0] + hueShift[degree] * strength + 360) % 360
    const newSaturation = clamp01(hslValue[1] * (1 + (saturationFactor[degree] - 1) * strength))
    const newLightness = clamp01(hslValue[2] + lightnessShift[degree] * strength)

    hslToRgb(newHue, newSaturation, newLightness, rgbValue)
    data[i] = rgbValue[0]
    data[i + 1] = rgbValue[1]
    data[i + 2] = rgbValue[2]
  }
}
