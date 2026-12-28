import type { Stage } from '../types'

/**
 * How strongly ±100 on a slider scales a channel. 0.2 means red/blue (or green)
 * are multiplied by up to 1.2 or 0.8: a clear shift without breaking skin tones.
 */
const STRENGTH = 0.2

/**
 * White balance: corrects (or adds) a color cast by scaling channels.
 * - Temperature: warmer = more red, less blue; cooler = the opposite.
 * - Tint: positive = magenta (less green); negative = green (more green).
 * Runs first, like on a camera, so later stages see the corrected colors.
 */
export const whiteBalance: Stage = (image, edits) => {
  const { temperature, tint } = edits
  if (!temperature && !tint) return

  const warmth = (temperature / 100) * STRENGTH
  const redGain = 1 + warmth
  const blueGain = 1 - warmth
  const greenGain = 1 - (tint / 100) * STRENGTH

  const { data } = image
  for (let i = 0; i < data.length; i += 3) {
    data[i] *= redGain
    data[i + 1] *= greenGain
    data[i + 2] *= blueGain
  }
}
