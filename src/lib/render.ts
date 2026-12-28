import { DEFAULT_EDITS, type Edits } from './edits'
import { applyGeometry } from './geometry'
import { loadPixels } from './loadImage'
import { applyEdits } from './pipeline/applyEdits'

/** Longest side of stored thumbnails: sharp in the grid on high-DPI screens, tiny to decode. */
export const THUMBNAIL_SIZE = 640

/** JPEG quality for exports and thumbnails: visually lossless, much smaller than PNG. */
const JPEG_QUALITY = 0.92

/**
 * Renders a photo with its edits into a JPEG: decode → crop/rotate → color
 * pipeline → encode. The same steps as the on-screen preview, but at any size.
 * Uses only worker-safe APIs (OffscreenCanvas, createImageBitmap), so it runs
 * inside render.worker.ts.
 * @param maxSize longest side of the output; Infinity = full resolution.
 */
export async function renderEdited(blob: Blob, edits: Edits, maxSize = Infinity): Promise<Blob> {
  const pixels = await loadPixels(blob, maxSize)
  const result = applyEdits(applyGeometry(pixels, edits), edits)

  const canvas = new OffscreenCanvas(result.width, result.height)
  canvas
    .getContext('2d')!
    .putImageData(new ImageData(result.data, result.width, result.height), 0, 0)
  return canvas.convertToBlob({ type: 'image/jpeg', quality: JPEG_QUALITY })
}

/** True when the edits change nothing, so the original can be shown as-is. */
export function isDefaultEdits(edits: Edits): boolean {
  // Edits is plain JSON data, so comparing the serialized form is a simple deep-equal.
  return JSON.stringify(edits) === JSON.stringify(DEFAULT_EDITS)
}

/** "beach.png" → "beach-edited.jpg" */
export function exportFileName(originalName: string): string {
  const base = originalName.replace(/\.[^.]+$/, '')
  return `${base}-edited.jpg`
}
