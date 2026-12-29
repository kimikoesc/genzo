import type { Edits } from '../../edits'
import { buildLut, lookup } from '../lut'
import type { Stage } from '../types'

/**
 * Light panel: exposure, contrast, highlights, shadows, whites, blacks.
 *
 * Every one of these sliders only depends on how bright a value is, so together
 * they form a single tone curve: input brightness (0–1) → output brightness.
 * We build that curve once per render as a lookup table and apply it to each
 * channel. (Lightroom works on luminance; per-channel is a simpler approximation.)
 */

/**
 * A smooth hump: 1 at `center`, falling to 0 at `center ± width`.
 * Used to limit a slider to one tonal range, e.g. shadows = hump around 0.25.
 */
function hump(x: number, center: number, width: number): number {
  const d = (x - center) / width
  return Math.max(0, 1 - d * d)
}

/**
 * The most a tonal-range slider moves a value at ±100. Kept below width / 2 so
 * the curve never bends backwards (that would invert tones and cause banding).
 */
const MAX_SHIFT = 0.12
const RANGE_WIDTH = 0.25

/** Where highlight recovery starts compressing: values above it are squeezed toward white. */
const RECOVERY_KNEE = 0.75

/**
 * A soft shoulder: values up to the knee are unchanged, and everything above
 * it, however bright, is squeezed smoothly into the space below 1. RAW files
 * keep values brighter than white (see raw.ts); this brings them back into view.
 */
function rollOff(v: number): number {
  if (v <= RECOVERY_KNEE) return v
  const room = 1 - RECOVERY_KNEE
  return RECOVERY_KNEE + room * (1 - Math.exp(-(v - RECOVERY_KNEE) / room))
}

/** Builds the light tone curve for the given edits. Exported for unit tests. */
export function lightCurve(edits: Edits): (x: number) => number {
  const { exposure, contrast, highlights, shadows, whites, blacks } = edits

  // Exposure is in stops (+1 = twice the light). Light doubles in linear space;
  // our values are gamma-encoded (~2.2), so doubling linear light = × 2^(1/2.2) here.
  const exposureGain = 2 ** (exposure / 2.2)
  const contrastAmount = contrast / 100

  return (x) => {
    let v = x * exposureGain

    // Contrast: blend toward an S-curve (smoothstep) for positive values,
    // or away from it (flatter) for negative values. Midtone 0.5 stays fixed.
    const clamped = Math.min(Math.max(v, 0), 1)
    const sCurve = clamped * clamped * (3 - 2 * clamped)
    v += contrastAmount * (sCurve - clamped)

    // Negative highlights also recover detail above white, blending toward the shoulder.
    if (highlights < 0) v += (-highlights / 100) * (rollOff(v) - v)

    // Each tonal-range slider nudges values only inside its own range.
    v += (blacks / 100) * MAX_SHIFT * hump(v, 0, RANGE_WIDTH)
    v += (shadows / 100) * MAX_SHIFT * hump(v, 0.25, RANGE_WIDTH)
    v += (highlights / 100) * MAX_SHIFT * hump(v, 0.75, RANGE_WIDTH)
    v += (whites / 100) * MAX_SHIFT * hump(v, 1, RANGE_WIDTH)
    return v
  }
}

export const light: Stage = (image, edits) => {
  const { exposure, contrast, highlights, shadows, whites, blacks } = edits
  // Skip the work entirely when no light slider has been moved.
  if (!exposure && !contrast && !highlights && !shadows && !whites && !blacks) return

  const curve = lightCurve(edits)
  const lut = buildLut(curve)
  const { data } = image
  // The table covers 0–1. Values above white (only RAW highlights, so few)
  // use the curve directly instead of being clipped by the table.
  for (let i = 0; i < data.length; i++) {
    data[i] = data[i] > 1 ? curve(data[i]) : lookup(lut, data[i])
  }
}
