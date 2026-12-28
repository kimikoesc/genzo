import { createCurve, isIdentityCurve } from '../curve'
import { buildLut, lookup } from '../lut'
import type { Stage } from '../types'

/**
 * Tone curve: the RGB curve adjusts brightness of all channels together, then
 * the Red, Green and Blue curves adjust each channel on its own (for color grading,
 * e.g. lifting blue in the shadows). Each curve becomes a lookup table.
 */
export const toneCurve: Stage = (image, edits) => {
  const { rgb, red, green, blue } = edits.curves
  if ([rgb, red, green, blue].every(isIdentityCurve)) return

  const rgbLut = buildLut(createCurve(rgb))
  const channelLuts = [red, green, blue].map((points) => buildLut(createCurve(points)))

  const { data } = image
  for (let i = 0; i < data.length; i++) {
    const channelLut = channelLuts[i % 3] // data is r, g, b, r, g, b...
    data[i] = lookup(channelLut, lookup(rgbLut, data[i]))
  }
}
