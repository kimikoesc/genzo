/**
 * The edit settings for one photo. Edits are plain data and never change the
 * original image: the render pipeline applies them on the fly. That makes
 * copy/paste (copy the object), reset (use DEFAULT_EDITS) and before/after cheap.
 *
 * Treat Edits as immutable: always create a new object instead of mutating,
 * because DEFAULT_EDITS is shared by every new photo.
 */

/** Crop rectangle in 0–1 units relative to the image, so it works at any resolution. */
export interface CropRect {
  x: number
  y: number
  width: number
  height: number
}

/** A tone curve control point. Both axes go from 0 (black) to 255 (white). */
export interface CurvePoint {
  x: number
  y: number
}

/**
 * One spot removal: the circle at (x, y) is covered with pixels copied from
 * the same-sized circle at (sourceX, sourceY). Positions are 0–1 units of the
 * original photo (before crop and rotation), so spots stay put when the photo
 * is reframed. `radius` is a share of the photo's longer side.
 * - heal: copies the texture, but matches the color and brightness around the spot.
 * - clone: copies the source exactly.
 */
export interface Spot {
  id: string
  x: number
  y: number
  sourceX: number
  sourceY: number
  radius: number
  mode: 'heal' | 'clone'
}

/**
 * One brush stroke of a mask: a line through `points` (0–1 units of the
 * original photo, like spots), `radius` wide (a share of the photo's longer
 * side). `feather` (0–1) is the soft share of the edge. Erase strokes remove
 * mask where they pass.
 */
export interface BrushStroke {
  points: { x: number; y: number }[]
  radius: number
  feather: number
  erase: boolean
}

/** The settings a mask can change, inside the mask only. Same ranges as the global sliders. */
export interface LocalAdjustments {
  lighting: number // 0 to 100: how strongly to match the mask's light to its reference
  exposure: number // -4 to 4 stops
  contrast: number // -100 to 100
  shadows: number // -100 to 100
  temperature: number // -100 to 100
  tint: number // -100 to 100
  saturation: number // -100 to 100
}

/** A painted area with its own adjustments, e.g. to lift a shadow. */
export interface Mask {
  id: string
  strokes: BrushStroke[]
  adjustments: LocalAdjustments
  /**
   * For "Match lighting": a well-lit circle whose color the masked area is
   * brought to, in the same units as stroke points and radii.
   */
  reference?: { x: number; y: number; radius: number }
}

export const NO_LOCAL_ADJUSTMENTS: LocalAdjustments = {
  lighting: 0,
  exposure: 0,
  contrast: 0,
  shadows: 0,
  temperature: 0,
  tint: 0,
  saturation: 0,
}

export type CurveChannel = 'rgb' | 'red' | 'green' | 'blue'

/** The 8 color ranges of the HSL panel, same as Lightroom. */
export const HSL_BANDS = [
  'red',
  'orange',
  'yellow',
  'green',
  'aqua',
  'blue',
  'purple',
  'magenta',
] as const
export type HslBand = (typeof HSL_BANDS)[number]

export interface HslAdjustment {
  hue: number // -100 to 100
  saturation: number // -100 to 100
  luminance: number // -100 to 100
}

export interface Edits {
  // Geometry
  crop: CropRect
  rotation: 0 | 90 | 180 | 270 // quarter turns
  straighten: number // -45 to 45 degrees
  /**
   * Width / height in pixels of a locked crop ratio (e.g. 1 for 1:1), if one was
   * chosen. The crop rectangle alone can't keep a ratio exact at every resolution
   * (it's made on the rounded preview), so the output size snaps to this.
   */
  cropAspect?: number

  // Spot removal, applied in order before crop and rotation
  spots: Spot[]

  // Brush masks with local adjustments, applied after the global color stages
  masks: Mask[]

  // White balance
  temperature: number // -100 (cool) to 100 (warm)
  tint: number // -100 (green) to 100 (magenta)

  // Light
  exposure: number // -5 to 5 stops
  contrast: number // -100 to 100
  highlights: number // -100 to 100
  shadows: number // -100 to 100
  whites: number // -100 to 100
  blacks: number // -100 to 100

  // Tone curve: one list of points per channel
  curves: Record<CurveChannel, CurvePoint[]>

  // Color
  vibrance: number // -100 to 100
  saturation: number // -100 to 100

  // HSL: one adjustment per color band
  hsl: Record<HslBand, HslAdjustment>

  // Detail
  sharpening: number // 0 to 150
  noiseReduction: number // 0 to 100, brightness noise
  colorNoiseReduction: number // 0 to 100, colored speckles

  // Effects
  clarity: number // -100 to 100
  vignette: number // -100 (dark edges) to 100 (light edges)
  grain: number // 0 to 100
}

/** A straight diagonal line: output equals input. */
const IDENTITY_CURVE: CurvePoint[] = [
  { x: 0, y: 0 },
  { x: 255, y: 255 },
]

const NEUTRAL_HSL: HslAdjustment = { hue: 0, saturation: 0, luminance: 0 }

/** Edits that leave the photo unchanged. Every new photo starts with these. */
export const DEFAULT_EDITS: Edits = {
  crop: { x: 0, y: 0, width: 1, height: 1 },
  rotation: 0,
  straighten: 0,

  spots: [],
  masks: [],

  temperature: 0,
  tint: 0,

  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,

  curves: { rgb: IDENTITY_CURVE, red: IDENTITY_CURVE, green: IDENTITY_CURVE, blue: IDENTITY_CURVE },

  vibrance: 0,
  saturation: 0,

  // Built from HSL_BANDS so adding a band can't leave it out here.
  hsl: Object.fromEntries(HSL_BANDS.map((band) => [band, NEUTRAL_HSL])) as Record<
    HslBand,
    HslAdjustment
  >,

  sharpening: 0,
  noiseReduction: 0,
  colorNoiseReduction: 0,

  clarity: 0,
  vignette: 0,
  grain: 0,
}
