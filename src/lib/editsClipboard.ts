import type { Edits } from './edits'

/**
 * In-app clipboard for edits (separate from the system clipboard, which can't
 * hold app data without extra permissions). Owned by App and passed down to
 * both the Library and Develop views.
 */
export interface EditsClipboard {
  /** The last copied edits, or null if nothing was copied yet. */
  copied: Edits | null
  copy: (edits: Edits) => void
}

/**
 * The part of copied edits that gets pasted. Crop, rotation, straighten,
 * removed spots and masks are left out, like Lightroom's default: framing and retouching
 * are specific to each photo, but a color look carries over well.
 */
export function pastableEdits(edits: Edits): Partial<Edits> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- these keys are dropped on purpose
  const { crop, rotation, straighten, cropAspect, spots, masks, ...look } = edits
  return look
}
