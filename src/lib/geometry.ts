import type { CropRect, Edits } from './edits'
import { sampleBilinear } from './pipeline/resample'
import { isFloatImage, type FloatImage, type PixelData, type SourceImage } from './pipeline/types'

/** The crop that keeps the whole image. */
export const FULL_CROP: CropRect = { x: 0, y: 0, width: 1, height: 1 }

export type GeometryEdits = Pick<Edits, 'crop' | 'rotation' | 'straighten' | 'cropAspect'>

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
  let outWidth = Math.max(1, Math.round(geometry.crop.width * frame.width))
  let outHeight = Math.max(1, Math.round(geometry.crop.height * frame.height))
  // With a locked ratio, trim the longer side (by at most a pixel or so) so
  // the result is exactly that ratio, e.g. a perfect square for 1:1.
  const ratio = geometry.cropAspect
  if (ratio) {
    if (outWidth / outHeight > ratio) outWidth = Math.max(1, Math.round(outHeight * ratio))
    else outHeight = Math.max(1, Math.round(outWidth / ratio))
  }
  return { width: outWidth, height: outHeight }
}

/**
 * Applies crop, rotation and straightening. 8-bit images are drawn with the
 * canvas (fast); float images (RAW) use the same transform in plain JS, since
 * the canvas would cut them down to 8 bits.
 */
export function applyGeometry<T extends SourceImage>(source: T, geometry: GeometryEdits): T {
  if (isIdentity(geometry)) return source
  if (isFloatImage(source)) return applyGeometryFloat(source, geometry) as T
  return applyGeometryCanvas(source, geometry) as T
}

function applyGeometryCanvas(source: PixelData, geometry: GeometryEdits): PixelData {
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

/**
 * Float version of applyGeometryCanvas: the same transform, run backwards.
 * For every output pixel we ask "where in the source does this come from?"
 * (undo the crop shift, rotation and straighten zoom) and sample there.
 */
export function applyGeometryFloat(source: FloatImage, geometry: GeometryEdits): FloatImage {
  const { crop, rotation, straighten } = geometry
  const frame = rotatedSize(source.width, source.height, rotation)
  const { width, height } = framedSize(source.width, source.height, geometry)
  const scale = straightenScale(frame.width, frame.height, straighten)
  const angle = ((rotation + straighten) * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const out = new Float32Array(width * height * 3)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Output pixel center, relative to the center of the rotated frame.
      const fx = x + 0.5 + crop.x * frame.width - frame.width / 2
      const fy = y + 0.5 + crop.y * frame.height - frame.height / 2
      // Rotate back and undo the straighten zoom to land in the source image.
      const sx = (fx * cos + fy * sin) / scale + source.width / 2
      const sy = (-fx * sin + fy * cos) / scale + source.height / 2
      sampleBilinear(source, sx, sy, out, (y * width + x) * 3)
    }
  }
  return { data: out, width, height }
}

type Point = { x: number; y: number }
type Size = { width: number; height: number }

/**
 * Where a point of the original photo lands in the framed photo (after
 * rotation, straightening and crop). Both in 0–1 units of their image. Used
 * to draw spots, which are stored on the original, over the framed preview.
 * The same transform as applyGeometryFloat, run forwards.
 */
export function sourceToFrame(point: Point, source: Size, geometry: GeometryEdits): Point {
  const { frame, scale, cos, sin, crop } = transform(source, geometry)
  const u = (point.x * source.width - source.width / 2) * scale
  const v = (point.y * source.height - source.height / 2) * scale
  const fx = u * cos - v * sin + frame.width / 2 - crop.x * frame.width
  const fy = u * sin + v * cos + frame.height / 2 - crop.y * frame.height
  return { x: fx / (crop.width * frame.width), y: fy / (crop.height * frame.height) }
}

/** The inverse of sourceToFrame: a point on the framed photo back to the original. */
export function frameToSource(point: Point, source: Size, geometry: GeometryEdits): Point {
  const { frame, scale, cos, sin, crop } = transform(source, geometry)
  const fx = point.x * crop.width * frame.width + crop.x * frame.width - frame.width / 2
  const fy = point.y * crop.height * frame.height + crop.y * frame.height - frame.height / 2
  return {
    x: ((fx * cos + fy * sin) / scale + source.width / 2) / source.width,
    y: ((-fx * sin + fy * cos) / scale + source.height / 2) / source.height,
  }
}

function transform(source: Size, { crop, rotation, straighten }: GeometryEdits) {
  const frame = rotatedSize(source.width, source.height, rotation)
  const angle = ((rotation + straighten) * Math.PI) / 180
  return {
    frame,
    crop,
    scale: straightenScale(frame.width, frame.height, straighten),
    cos: Math.cos(angle),
    sin: Math.sin(angle),
  }
}
