import { DEFAULT_EDITS, type Edits } from './edits'
import { applyGeometry } from './geometry'
import { loadPixels } from './loadImage'
import { applyEdits } from './pipeline/applyEdits'
import { applySpots } from './spots'

/** Longest side of stored thumbnails: sharp in the grid on high-DPI screens, tiny to decode. */
export const THUMBNAIL_SIZE = 640

/** How renderEdited encodes its result. */
export interface EncodeOptions {
  /** Longest side of the output; Infinity = full resolution. */
  maxSize: number
  type: 'image/jpeg' | 'image/png'
  /** JPEG quality, 0–1. 0.92 is visually lossless and much smaller than PNG. */
  quality: number
}

/** Settings for thumbnails, and the starting point for exports. */
export const DEFAULT_ENCODE: EncodeOptions = {
  maxSize: Infinity,
  type: 'image/jpeg',
  quality: 0.92,
}

/**
 * Renders a photo with its edits into a JPEG or PNG: decode → spot removal → crop/rotate →
 * color pipeline → encode. The same steps as the on-screen preview, but at any size.
 * Uses only worker-safe APIs (OffscreenCanvas, createImageBitmap), so it runs
 * inside render.worker.ts.
 */
export async function renderEdited(
  blob: Blob,
  edits: Edits,
  { maxSize, type, quality }: EncodeOptions = DEFAULT_ENCODE,
): Promise<Blob> {
  // Scaled before cropping, so maxSize limits the uncropped photo and a crop
  // comes out smaller still.
  const pixels = await loadPixels(blob, maxSize)
  const result = applyEdits(applyGeometry(applySpots(pixels, edits.spots), edits), edits)

  const canvas = new OffscreenCanvas(result.width, result.height)
  canvas
    .getContext('2d')!
    .putImageData(new ImageData(result.data, result.width, result.height), 0, 0)
  return canvas.convertToBlob({ type, quality })
}

/** True when the edits change nothing, so the original can be shown as-is. */
export function isDefaultEdits(edits: Edits): boolean {
  // Edits is plain JSON data, so comparing the serialized form is a simple deep-equal.
  return JSON.stringify(edits) === JSON.stringify(DEFAULT_EDITS)
}
