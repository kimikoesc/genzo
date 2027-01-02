import type { Mask } from '../../../lib/edits'

/** Brush settings for new strokes: size as a share of the photo's longer side, feather 0–1. */
export interface MaskBrush {
  radius: number
  feather: number
  erase: boolean
}

export const DEFAULT_MASK_BRUSH: MaskBrush = { radius: 0.04, feather: 0.5, erase: false }

/**
 * Reports new masks. `separateStep` is true for adding or removing a mask or
 * starting a stroke, so each is its own undo step; a stroke being drawn and
 * slider drags merge.
 */
export type MasksChangeHandler = (masks: Mask[], separateStep?: boolean) => void
