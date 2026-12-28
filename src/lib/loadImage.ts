import type { PixelData } from './pipeline/types'

/** Longest side of the editing preview. Big enough for a screen, small enough to stay fast. */
export const PREVIEW_MAX_SIZE = 1600

/**
 * Decodes an image Blob and returns its pixels, scaled down so the longest
 * side is at most `maxSize`. createImageBitmap applies the EXIF orientation,
 * so phone photos come out the right way up.
 */
export async function loadPixels(blob: Blob, maxSize = PREVIEW_MAX_SIZE): Promise<PixelData> {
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
