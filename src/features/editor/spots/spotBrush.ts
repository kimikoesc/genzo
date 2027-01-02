import type { Spot } from '../../../lib/edits'

/** Settings for new spots: size as a share of the photo's longer side, and heal or clone. */
export interface SpotBrush {
  radius: number
  mode: Spot['mode']
}

export const DEFAULT_SPOT_BRUSH: SpotBrush = { radius: 0.02, mode: 'heal' }

/**
 * Reports new spots. `separateStep` is true for adding and removing spots, so
 * each is its own undo step; moves and resizes merge like a slider drag.
 */
export type SpotsChangeHandler = (spots: Spot[], separateStep?: boolean) => void
