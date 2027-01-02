import type { Edits } from '../lib/edits'
import type { Photo } from '../lib/photo'
import { EMPTY_HISTORY, recordEdit, stepHistory, type EditHistory } from './editHistory'

/**
 * All photo state changes go through this reducer. It is a pure function
 * (no IndexedDB, no DOM), which keeps it easy to read and to unit test.
 * Saving to IndexedDB happens separately in PhotoProvider.
 */

export interface PhotoState {
  photos: Photo[]
  /** False until photos have been read from IndexedDB on startup. */
  loaded: boolean
  /** Undo/redo history per photo id (in memory only; see editHistory.ts). */
  history: Record<string, EditHistory>
}

export type PhotoAction =
  | { type: 'LOADED'; photos: Photo[] }
  | { type: 'ADD'; photos: Photo[] }
  | { type: 'DELETE'; ids: string[] }
  | { type: 'SET_FAVORITE'; ids: string[]; favorite: boolean }
  /**
   * Merges `changes` into the edits of every photo in `ids`. Covers a slider
   * move (one field), paste (all fields) and reset (DEFAULT_EDITS).
   * Nested fields like `hsl` are replaced whole, so pass the full object.
   * `at` (Date.now()) lets the history merge a slider drag into one undo step.
   */
  | {
      type: 'UPDATE_EDITS'
      ids: string[]
      changes: Partial<Edits>
      at: number
      /** Never merge into the previous undo step (e.g. adding a spot right after another). */
      separateStep?: boolean
    }
  /** Steps the edits of each photo in `ids` one step back (undo) or forward (redo). */
  | { type: 'UNDO' | 'REDO'; ids: string[] }
  /** Sets or (with undefined) removes the library photo used as this photo's inspiration. */
  | { type: 'SET_INSPIRATION'; id: string; inspirationId: string | undefined }
  /** Stores the small preview image made after upload (see Photo.thumbnail). */
  | { type: 'SET_THUMBNAIL'; id: string; thumbnail: Blob }

/**
 * Photos are kept sorted by file name, A to Z. Numbers compare as numbers,
 * like in Finder, so IMG_2 comes before IMG_10.
 */
const nameOrder = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
const byName = (photos: Photo[]) => photos.toSorted((a, b) => nameOrder.compare(a.name, b.name))

export const initialPhotoState: PhotoState = { photos: [], loaded: false, history: {} }

export function photoReducer(state: PhotoState, action: PhotoAction): PhotoState {
  switch (action.type) {
    case 'LOADED':
      return { photos: byName(action.photos), loaded: true, history: {} }

    case 'ADD':
      return { ...state, photos: byName([...state.photos, ...action.photos]) }

    case 'DELETE':
      return {
        ...state,
        history: Object.fromEntries(
          Object.entries(state.history).filter(([id]) => !action.ids.includes(id)),
        ),
        photos: state.photos
          .filter((p) => !action.ids.includes(p.id))
          // A deleted photo can't stay another photo's inspiration.
          .map((p) =>
            p.inspirationId && action.ids.includes(p.inspirationId)
              ? { ...p, inspirationId: undefined }
              : p,
          ),
      }

    case 'SET_FAVORITE':
      return {
        ...state,
        photos: state.photos.map((p) =>
          action.ids.includes(p.id) ? { ...p, favorite: action.favorite } : p,
        ),
      }

    case 'UPDATE_EDITS': {
      const history = { ...state.history }
      // With no single key to match, recordEdit starts a new step.
      const changedKeys = action.separateStep ? [] : Object.keys(action.changes)
      const photos = state.photos.map((p) => {
        if (!action.ids.includes(p.id)) return p
        history[p.id] = recordEdit(history[p.id] ?? EMPTY_HISTORY, p.edits, changedKeys, action.at)
        return { ...p, edits: { ...p.edits, ...action.changes } }
      })
      return { ...state, photos, history }
    }

    case 'UNDO':
    case 'REDO': {
      const direction = action.type === 'UNDO' ? 'undo' : 'redo'
      const history = { ...state.history }
      const photos = state.photos.map((p) => {
        if (!action.ids.includes(p.id)) return p
        const step = stepHistory(history[p.id] ?? EMPTY_HISTORY, p.edits, direction)
        if (!step) return p // nothing to undo/redo for this photo
        history[p.id] = step.history
        return { ...p, edits: step.edits }
      })
      return { ...state, photos, history }
    }

    case 'SET_INSPIRATION':
      return {
        ...state,
        photos: state.photos.map((p) =>
          p.id === action.id ? { ...p, inspirationId: action.inspirationId } : p,
        ),
      }

    case 'SET_THUMBNAIL':
      return {
        ...state,
        photos: state.photos.map((p) =>
          p.id === action.id ? { ...p, thumbnail: action.thumbnail } : p,
        ),
      }
  }
}
