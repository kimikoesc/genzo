import { createContext, useContext } from 'react'
import type { Edits } from '../lib/edits'
import type { Photo } from '../lib/photo'

/** Everything components can read or do with photos. Provided by <PhotoProvider>. */
export interface PhotoContextValue {
  photos: Photo[]
  loaded: boolean
  addPhotos: (files: File[]) => void
  deletePhotos: (ids: string[]) => void
  setFavorite: (ids: string[], favorite: boolean) => void
  /**
   * Changes edits. Quick repeated changes to one setting merge into one undo
   * step (a slider drag); `separateStep` keeps this change its own step.
   */
  updateEdits: (
    ids: string[],
    changes: Partial<Edits>,
    options?: { separateStep?: boolean },
  ) => void
  /** Steps each photo's edits one step back / forward. */
  undo: (ids: string[]) => void
  redo: (ids: string[]) => void
  canUndo: (id: string) => boolean
  canRedo: (id: string) => boolean
  /** Uses another library photo as this photo's inspiration, or removes it with undefined. */
  setInspiration: (id: string, inspirationId: string | undefined) => void
  /** True when a photo's file couldn't be decoded (e.g. an unsupported RAW format). */
  isUnreadable: (id: string) => boolean
}

export const PhotoContext = createContext<PhotoContextValue | null>(null)

/** Access photo state and actions from any component inside <PhotoProvider>. */
export function usePhotos(): PhotoContextValue {
  const value = useContext(PhotoContext)
  if (!value) throw new Error('usePhotos must be used inside <PhotoProvider>')
  return value
}
