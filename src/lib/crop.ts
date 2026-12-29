import type { CropRect } from './edits'

/**
 * Pure crop-box math in 0–1 units of the frame. Kept separate from the
 * overlay component so the rules can be unit tested without a browser.
 */

/** Smallest crop side, so the box can't collapse to nothing. */
export const MIN_CROP_SIZE = 0.05

export type CropHandle = 'nw' | 'ne' | 'sw' | 'se'

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max)

/** Moves the crop box by (dx, dy) without letting it leave the frame. */
export function moveCrop(crop: CropRect, dx: number, dy: number): CropRect {
  return {
    ...crop,
    x: clamp(crop.x + dx, 0, 1 - crop.width),
    y: clamp(crop.y + dy, 0, 1 - crop.height),
  }
}

/**
 * Resizes the crop box by dragging one corner to `pointer`; the opposite corner stays put.
 * @param ratio width / height in 0–1 frame units to keep, or null for free-form.
 */
export function resizeCrop(
  crop: CropRect,
  handle: CropHandle,
  pointer: { x: number; y: number },
  ratio: number | null,
): CropRect {
  const east = handle === 'ne' || handle === 'se'
  const south = handle === 'sw' || handle === 'se'

  // The fixed corner, opposite the one being dragged.
  const fixedX = east ? crop.x : crop.x + crop.width
  const fixedY = south ? crop.y : crop.y + crop.height
  // Room available between the fixed corner and the frame edge, in the drag direction.
  const maxWidth = east ? 1 - fixedX : fixedX
  const maxHeight = south ? 1 - fixedY : fixedY

  let width = clamp(Math.abs(clamp(pointer.x, 0, 1) - fixedX), MIN_CROP_SIZE, maxWidth)
  let height = clamp(Math.abs(clamp(pointer.y, 0, 1) - fixedY), MIN_CROP_SIZE, maxHeight)

  if (ratio !== null) {
    // Follow whichever side the pointer moved more, then shrink both if it no longer fits.
    if (width / height > ratio) height = width / ratio
    else width = height * ratio
    const fit = Math.min(1, maxWidth / width, maxHeight / height)
    width *= fit
    height *= fit
  }

  return {
    x: east ? fixedX : fixedX - width,
    y: south ? fixedY : fixedY - height,
    width,
    height,
  }
}

/**
 * Grows or shrinks the crop box from its bottom-right corner by (dx, dy), as
 * the keyboard does. With a locked ratio both sides change together, so a
 * single arrow key can shrink the box too.
 */
export function resizeCropBy(
  crop: CropRect,
  dx: number,
  dy: number,
  ratio: number | null,
): CropRect {
  if (ratio !== null) {
    const widthChange = dx || dy * ratio
    dx = widthChange
    dy = widthChange / ratio
  }
  const corner = { x: crop.x + crop.width + dx, y: crop.y + crop.height + dy }
  return resizeCrop(crop, 'se', corner, ratio)
}

/** The largest crop with the given ratio (0–1 frame units), centered in the frame. */
export function centeredCrop(ratio: number): CropRect {
  const width = ratio >= 1 ? 1 : ratio
  const height = ratio >= 1 ? 1 / ratio : 1
  return { x: (1 - width) / 2, y: (1 - height) / 2, width, height }
}

export type AspectPreset = 'free' | 'original' | '1:1' | '4:5' | '3:2' | '16:9'

const PRESET_RATIOS: Partial<Record<AspectPreset, number>> = {
  '1:1': 1,
  '4:5': 4 / 5,
  '3:2': 3 / 2,
  '16:9': 16 / 9,
}

/**
 * The crop ratio to lock, in 0–1 frame units (null = free-form).
 * Presets follow the photo's orientation: "3:2" on a portrait photo means 2:3.
 * @param frameAspect width / height of the rotated image in pixels.
 */
export function lockedRatio(preset: AspectPreset, frameAspect: number): number | null {
  if (preset === 'original') return 1 // the frame's own shape is 1:1 in frame units
  const pixelRatio = presetPixelRatio(preset, frameAspect)
  if (pixelRatio === null) return null
  // Frame units are stretched by the frame's shape, so convert pixel ratio to them.
  return pixelRatio / frameAspect
}

/**
 * A preset's exact width / height in pixels, turned to match the photo's
 * orientation. Null for free-form and "original" (which keeps the photo's own shape).
 */
export function presetPixelRatio(preset: AspectPreset, frameAspect: number): number | null {
  const ratio = PRESET_RATIOS[preset]
  if (ratio === undefined) return null
  return ratio !== 1 && ratio > 1 !== frameAspect > 1 ? 1 / ratio : ratio
}
