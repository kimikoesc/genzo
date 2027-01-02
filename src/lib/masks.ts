import {
  DEFAULT_EDITS,
  type BrushStroke,
  type Edits,
  type LocalAdjustments,
  type Mask,
  NO_LOCAL_ADJUSTMENTS,
} from './edits'
import { rotatedSize, sourceToFrame, straightenScale, type GeometryEdits } from './geometry'
import { boxBlur } from './pipeline/blur'
import { color } from './pipeline/stages/color'
import { light } from './pipeline/stages/light'
import { whiteBalance } from './pipeline/stages/whiteBalance'
import type { FloatImage, Stage } from './pipeline/types'

/**
 * Brush masks: painted areas with their own adjustments, like Lightroom's
 * brush. Strokes are stored on the original photo (like spots); when
 * rendering they are drawn as a soft 0–1 mask over the framed image, the
 * mask's adjustments are applied there, and blended in by the mask's strength.
 * Match lighting (see matchLighting) is how a mask removes a shadow.
 */

/** Pixel size of the original photo, as seen at the scale of a framed image (which may be a small draft). */
function sourceSizeOf(image: FloatImage, geometry: GeometryEdits) {
  const frame = {
    width: image.width / geometry.crop.width,
    height: image.height / geometry.crop.height,
  }
  return rotatedSize(frame.width, frame.height, geometry.rotation) // a quarter turn swaps them back
}

/** The mask's strength per pixel (0–1) and the box that holds all of it. */
export interface MaskAlpha {
  alpha: Float32Array
  /** Inclusive pixel bounds of the painted area; null when nothing is painted. */
  bounds: { x0: number; y0: number; x1: number; y1: number } | null
}

/**
 * Draws a mask's strokes at the size of a framed image: each stroke is a line
 * with round ends, solid in the middle and fading over its feathered edge.
 * Painting keeps the strongest value; erasing cuts it back.
 */
export function rasterizeMask(
  strokes: BrushStroke[],
  width: number,
  height: number,
  geometry: GeometryEdits,
): MaskAlpha {
  const alpha = new Float32Array(width * height)
  const source = sourceSizeOf({ data: alpha, width, height }, geometry)
  const frame = rotatedSize(source.width, source.height, geometry.rotation)
  const radiusScale =
    Math.max(source.width, source.height) *
    straightenScale(frame.width, frame.height, geometry.straighten)
  let bounds: MaskAlpha['bounds'] = null

  for (const stroke of strokes) {
    const radius = stroke.radius * radiusScale
    const solid = radius * (1 - stroke.feather) // fully masked within this distance
    const points = stroke.points.map((p) => {
      const framed = sourceToFrame(p, source, geometry)
      return { x: framed.x * width, y: framed.y * height }
    })
    // A single click is a dot: a segment from the point to itself.
    const segments = points.length === 1 ? [[points[0], points[0]]] : []
    for (let i = 1; i < points.length; i++) segments.push([points[i - 1], points[i]])

    for (const [a, b] of segments) {
      const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - radius))
      const x1 = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x) + radius))
      const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - radius))
      const y1 = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y) + radius))
      if (x0 > x1 || y0 > y1) continue
      const dx = b.x - a.x
      const dy = b.y - a.y
      const lengthSquared = dx * dx + dy * dy
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          // Distance from the pixel center to the segment a–b.
          const px = x + 0.5 - a.x
          const py = y + 0.5 - a.y
          const t = lengthSquared
            ? Math.min(1, Math.max(0, (px * dx + py * dy) / lengthSquared))
            : 0
          const distance = Math.hypot(px - t * dx, py - t * dy)
          if (distance >= radius) continue
          const edge = distance <= solid ? 1 : (radius - distance) / (radius - solid)
          const strength = edge * edge * (3 - 2 * edge) // smoothstep: soft, with no visible ring
          const i = y * width + x
          alpha[i] = stroke.erase ? Math.min(alpha[i], 1 - strength) : Math.max(alpha[i], strength)
        }
      }
      if (!stroke.erase) {
        bounds = bounds
          ? {
              x0: Math.min(bounds.x0, x0),
              y0: Math.min(bounds.y0, y0),
              x1: Math.max(bounds.x1, x1),
              y1: Math.max(bounds.y1, y1),
            }
          : { x0, y0, x1, y1 }
      }
    }
  }
  return { alpha, bounds }
}

/** The stages a mask can adjust, run with the mask's values and everything else neutral. */
const LOCAL_STAGES: Stage[] = [whiteBalance, light, color]

const isNeutral = (adjustments: LocalAdjustments) =>
  Object.values(adjustments).every((v) => v === 0)

/**
 * Pipeline stage: applies each mask's adjustments inside its mask. Only the
 * box around the painted area is processed, so a small mask costs little.
 */
export const masks: Stage = (image, edits) => {
  for (const mask of edits.masks) {
    if (isNeutral(mask.adjustments)) continue
    const { alpha, bounds } = rasterizeMask(mask.strokes, image.width, image.height, edits)
    if (!bounds) continue
    const lighting =
      mask.adjustments.lighting && mask.reference ? lightingTarget(image, mask, edits) : null
    applyInMask(image, alpha, bounds, mask.adjustments, lighting)
  }
}

/**
 * Blur radius that separates light from texture, as a share of the photo's
 * longer side: wide enough to average out grain and pores, narrow enough to
 * follow a shadow's edge. Wider leaves a dark ring along the shadow's edge.
 */
const SHADING_BLUR = 0.005
/** Limits on how much Match lighting may brighten or darken a pixel (4× is 2 stops). */
const MIN_GAIN = 0.25
const MAX_GAIN = 4

type LightingTarget = { color: [number, number, number]; blurRadius: number; amount: number }

/**
 * The reference for Match lighting at this render's size: the average color
 * inside the reference circle, and how far to blur. Null when the reference
 * is outside the framed photo (e.g. cropped away).
 */
function lightingTarget(
  image: FloatImage,
  mask: Mask,
  geometry: GeometryEdits,
): LightingTarget | null {
  const reference = mask.reference!
  const { width, height, data } = image
  const source = sourceSizeOf(image, geometry)
  const frame = rotatedSize(source.width, source.height, geometry.rotation)
  const toPixels =
    Math.max(source.width, source.height) *
    straightenScale(frame.width, frame.height, geometry.straighten)
  const center = sourceToFrame(reference, source, geometry)
  const cx = center.x * width
  const cy = center.y * height
  const radius = Math.max(2, reference.radius * toPixels)

  const sum = [0, 0, 0]
  let count = 0
  for (let y = Math.max(0, Math.floor(cy - radius)); y <= Math.min(height - 1, cy + radius); y++) {
    for (let x = Math.max(0, Math.floor(cx - radius)); x <= Math.min(width - 1, cx + radius); x++) {
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > radius) continue
      for (let c = 0; c < 3; c++) sum[c] += data[(y * width + x) * 3 + c]
      count++
    }
  }
  if (count === 0) return null
  return {
    color: [sum[0] / count, sum[1] / count, sum[2] / count],
    blurRadius: Math.max(1, Math.round(SHADING_BLUR * Math.max(width, height))),
    amount: mask.adjustments.lighting / 100,
  }
}

/**
 * Match lighting, in place: treats the blurred image as the light falling on
 * each pixel and the rest as texture. Each channel is multiplied by
 * (reference color ÷ blurred color), so a shadow's darkness and color cast
 * are lifted to the reference's, gradient edges included, while the texture
 * stays. Where the area is already as bright as the reference, the gain is ~1.
 */
function matchLighting(region: FloatImage, target: LightingTarget) {
  const { data, width, height } = region
  const pixels = width * height
  for (let c = 0; c < 3; c++) {
    const channel = new Float32Array(pixels)
    for (let p = 0; p < pixels; p++) channel[p] = data[p * 3 + c]
    const light = boxBlur(channel, width, height, target.blurRadius)
    for (let p = 0; p < pixels; p++) {
      const gain = Math.min(
        MAX_GAIN,
        Math.max(MIN_GAIN, target.color[c] / Math.max(light[p], 1e-3)),
      )
      data[p * 3 + c] *= 1 + target.amount * (gain - 1)
    }
  }
}

function applyInMask(
  image: FloatImage,
  alpha: Float32Array,
  { x0, y0, x1, y1 }: NonNullable<MaskAlpha['bounds']>,
  adjustments: LocalAdjustments,
  lighting: LightingTarget | null,
) {
  // Copy the box out, adjust the copy, then blend it back by mask strength.
  const boxWidth = x1 - x0 + 1
  const region: FloatImage = {
    data: new Float32Array(boxWidth * (y1 - y0 + 1) * 3),
    width: boxWidth,
    height: y1 - y0 + 1,
  }
  for (let y = y0; y <= y1; y++) {
    const from = (y * image.width + x0) * 3
    region.data.set(image.data.subarray(from, from + boxWidth * 3), (y - y0) * boxWidth * 3)
  }
  if (lighting) matchLighting(region, lighting)
  const local: Edits = { ...DEFAULT_EDITS, ...adjustments }
  for (const stage of LOCAL_STAGES) stage(region, local)

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const a = alpha[y * image.width + x]
      if (a === 0) continue
      const i = (y * image.width + x) * 3
      const r = ((y - y0) * boxWidth + (x - x0)) * 3
      for (let c = 0; c < 3; c++) image.data[i + c] += a * (region.data[r + c] - image.data[i + c])
    }
  }
}

/** A new, empty mask. */
export function createMask(): Mask {
  return {
    id: crypto.randomUUID(),
    strokes: [],
    adjustments: NO_LOCAL_ADJUSTMENTS,
  }
}
