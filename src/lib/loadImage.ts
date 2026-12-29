import { isRawBlob } from './files'
import { scaleFloat } from './pipeline/resample'
import { isFloatImage, type PixelData, type SourceImage } from './pipeline/types'
import { decodeRaw } from './raw'

/** Longest side of the editing preview. Big enough for a screen, small enough to stay fast. */
export const PREVIEW_MAX_SIZE = 1600

/**
 * Decodes an image Blob and returns its pixels, scaled down so the longest
 * side is at most `maxSize`. createImageBitmap applies the EXIF orientation,
 * so phone photos come out the right way up. RAW files are decoded with
 * LibRaw into floats instead (see raw.ts).
 */
export async function loadPixels(blob: Blob, maxSize = PREVIEW_MAX_SIZE): Promise<SourceImage> {
  if (isRawBlob(blob)) {
    // Previews and thumbnails don't need every sensor pixel: half size is ~4x faster.
    const halfSize = maxSize !== Infinity
    return scaleFloat(await decodeRaw(blob, halfSize), maxSize)
  }

  const bitmap = await createImageBitmap(blob)
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)

  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not supported')
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close() // free the decoded full-size image right away

  return ctx.getImageData(0, 0, width, height)
}

/**
 * Returns a scaled-down copy of `pixels` with the longest side at most
 * `maxSize` (or the same pixels if already small enough).
 */
export function scalePixels(pixels: PixelData, maxSize: number): PixelData {
  const scale = maxSize / Math.max(pixels.width, pixels.height)
  if (scale >= 1) return pixels

  const source = new OffscreenCanvas(pixels.width, pixels.height)
  source
    .getContext('2d')!
    .putImageData(new ImageData(pixels.data, pixels.width, pixels.height), 0, 0)

  const width = Math.max(1, Math.round(pixels.width * scale))
  const height = Math.max(1, Math.round(pixels.height * scale))
  const target = new OffscreenCanvas(width, height)
  const ctx = target.getContext('2d')!
  ctx.drawImage(source, 0, 0, width, height)
  return ctx.getImageData(0, 0, width, height)
}

/** Scales either kind of image (see scalePixels and scaleFloat). */
export function scaleImage<T extends SourceImage>(image: T, maxSize: number): T {
  return (isFloatImage(image) ? scaleFloat(image, maxSize) : scalePixels(image, maxSize)) as T
}
