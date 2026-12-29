import type { Edits } from '../lib/edits'
import type { Photo } from '../lib/photo'

/**
 * All photo state changes go through this reducer. It is a pure function
 * (no IndexedDB, no DOM), which keeps it easy to read and to unit test.
 * Saving to IndexedDB happens separately in PhotoProvider.
 */

export interface PhotoState {
  photos: Photo[]
  /** False until photos have been read from IndexedDB on startup. */
  loaded: boolean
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
   */
  | { type: 'UPDATE_EDITS'; ids: string[]; changes: Partial<Edits> }
  /** Sets or (with undefined) removes the library photo used as this photo's inspiration. */
  | { type: 'SET_INSPIRATION'; id: string; inspirationId: string | undefined }
  /** Stores the small preview image made after upload (see Photo.thumbnail). */
  | { type: 'SET_THUMBNAIL'; id: string; thumbnail: Blob }

export const initialPhotoState: PhotoState = { photos: [], loaded: false }

export function photoReducer(state: PhotoState, action: PhotoAction): PhotoState {
  switch (action.type) {
    case 'LOADED':
      return { photos: action.photos, loaded: true }

    case 'ADD':
      return { ...state, photos: [...state.photos, ...action.photos] }

    case 'DELETE':
      return {
        ...state,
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

    case 'UPDATE_EDITS':
      return {
        ...state,
        photos: state.photos.map((p) =>
          action.ids.includes(p.id) ? { ...p, edits: { ...p.edits, ...action.changes } } : p,
        ),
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
