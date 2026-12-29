import type { CropRect, Edits } from './edits'
import type { PixelData } from './pipeline/types'

/** The crop that keeps the whole image. */
export const FULL_CROP: CropRect = { x: 0, y: 0, width: 1, height: 1 }

export type GeometryEdits = Pick<Edits, 'crop' | 'rotation' | 'straighten'>

/** Size of the image after quarter-turn rotation: 90° and 270° swap width and height. */
export function rotatedSize(width: number, height: number, rotation: number) {
  return rotation % 180 === 0 ? { width, height } : { width: height, height: width }
}

/**
 * How much to enlarge a straightened image so its tilted edges stay outside
 * the frame (no blank corners), like Lightroom's straighten tool.
 * A w×h image rotated by θ covers a w×h frame when scaled by
 * cos θ + sin θ × (longer side / shorter side).
 */
export function straightenScale(width: number, height: number, degrees: number): number {
  const angle = Math.abs((degrees * Math.PI) / 180)
  const longToShort = Math.max(width, height) / Math.min(width, height)
  return Math.cos(angle) + Math.sin(angle) * longToShort
}

const isIdentity = ({ crop, rotation, straighten }: GeometryEdits) =>
  rotation === 0 &&
  straighten === 0 &&
  crop.x === 0 &&
  crop.y === 0 &&
  crop.width === 1 &&
  crop.height === 1

/**
 * Applies rotation, straightening and crop, in that order, and returns the
 * resulting pixels. Runs before the color pipeline. The crop rectangle is in
 * 0–1 units of the rotated frame, so the same edits work at any resolution.
 * Uses canvas transforms, so the browser does the resampling.
 */
/**
 * Size of the image after crop and rotation, without rendering it. The
 * preview viewport needs it to size the canvas before the worker has drawn.
 */
export function framedSize(width: number, height: number, geometry: GeometryEdits) {
  const frame = rotatedSize(width, height, geometry.rotation)
  return {
    width: Math.max(1, Math.round(geometry.crop.width * frame.width)),
    height: Math.max(1, Math.round(geometry.crop.height * frame.height)),
  }
}

export function applyGeometry(source: PixelData, geometry: GeometryEdits): PixelData {
  if (isIdentity(geometry)) return source
  const { crop, rotation, straighten } = geometry

  const sourceCanvas = new OffscreenCanvas(source.width, source.height)
  sourceCanvas
    .getContext('2d')!
    .putImageData(new ImageData(source.data, source.width, source.height), 0, 0)

  const frame = rotatedSize(source.width, source.height, rotation)
  const { width: outWidth, height: outHeight } = framedSize(source.width, source.height, geometry)
  const scale = straightenScale(frame.width, frame.height, straighten)

  const out = new OffscreenCanvas(outWidth, outHeight)
  const ctx = out.getContext('2d')!
  // Read these transforms bottom-up: the image is centered on the origin,
  // enlarged for straightening, rotated, moved to the frame's center, and
  // finally shifted so the crop's top-left corner lands at (0, 0).
  ctx.translate(-crop.x * frame.width, -crop.y * frame.height)
  ctx.translate(frame.width / 2, frame.height / 2)
  ctx.rotate(((rotation + straighten) * Math.PI) / 180)
  ctx.scale(scale, scale)
  ctx.drawImage(sourceCanvas, -source.width / 2, -source.height / 2)

  return ctx.getImageData(0, 0, outWidth, outHeight)
}
