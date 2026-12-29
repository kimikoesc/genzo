import type { Edits } from '../lib/edits'

/**
 * Undo/redo history for one photo's edits. Edits are immutable objects, so
 * history is just a list of earlier `Edits` snapshots: undo swaps the
 * current edits with the last snapshot. Kept in memory only (not saved).
 */
export interface EditHistory {
  /** Older edits, oldest first. Undo restores the last one. */
  past: Edits[]
  /** Edits that were undone, oldest undo last. Redo restores the last one. */
  future: Edits[]
  /** The single setting changed by the last recorded edit, if it changed exactly one. */
  lastKey: string | null
  /** When the last recorded edit happened (ms). */
  lastAt: number
}

export const EMPTY_HISTORY: EditHistory = { past: [], future: [], lastKey: null, lastAt: 0 }

/** Oldest steps are dropped beyond this, to bound memory. */
const MAX_STEPS = 100
/**
 * Changes to the same setting closer together than this count as one step,
 * so a whole slider drag (dozens of changes) is undone in one go.
 */
export const MERGE_WINDOW_MS = 1000

/**
 * Records an edit about to replace `current`.
 * @param changedKeys the settings the edit changes
 * @param at the time of the edit (passed in so this stays a pure function)
 */
export function recordEdit(
  history: EditHistory,
  current: Edits,
  changedKeys: string[],
  at: number,
): EditHistory {
  const key = changedKeys.length === 1 ? changedKeys[0] : null
  const continuesLastEdit =
    key !== null && key === history.lastKey && at - history.lastAt < MERGE_WINDOW_MS
  return {
    // Continuing a drag: the snapshot from before the drag is already saved.
    past: continuesLastEdit ? history.past : [...history.past, current].slice(-MAX_STEPS),
    future: [], // a new edit makes the undone steps unreachable, like in any editor
    lastKey: key,
    lastAt: at,
  }
}

/**
 * Moves one step back (undo) or forward (redo). Returns the edits to show and
 * the new history, or null when there is nothing to undo/redo.
 */
export function stepHistory(
  history: EditHistory,
  current: Edits,
  direction: 'undo' | 'redo',
): { edits: Edits; history: EditHistory } | null {
  const from = direction === 'undo' ? history.past : history.future
  const edits = from.at(-1)
  if (!edits) return null
  const remaining = from.slice(0, -1)
  const to = direction === 'undo' ? history.future : history.past
  const filled = [...to, current]
  return {
    edits,
    history: {
      past: direction === 'undo' ? remaining : filled,
      future: direction === 'undo' ? filled : remaining,
      lastKey: null, // the next edit always starts a new step
      lastAt: 0,
    },
  }
}
