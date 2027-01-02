import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { DEFAULT_EDITS } from '../lib/edits'
import { createPhoto, type Photo } from '../lib/photo'
import { THUMBNAIL_SIZE } from '../lib/render'
import { renderInWorker } from '../lib/renderClient'
import * as storage from '../lib/storage'
import { PhotoContext, type PhotoContextValue } from './photoContext'
import { initialPhotoState, photoReducer } from './photoReducer'

/** How long changes must stop before they are written to IndexedDB. */
const SAVE_DELAY_MS = 500

/**
 * Holds the photo library state and keeps IndexedDB in sync with it.
 * Wrap the app in this once (see main.tsx), then use the usePhotos() hook.
 */
export function PhotoProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(photoReducer, initialPhotoState)

  // 1. On startup, load saved photos from IndexedDB.
  useEffect(() => {
    // Ignore the result if this effect was cleaned up (React StrictMode runs it twice in dev).
    let cancelled = false
    storage
      .loadPhotos()
      .then((photos) => {
        if (!cancelled) dispatch({ type: 'LOADED', photos })
      })
      .catch((error) => {
        console.error('Could not load photos from IndexedDB', error)
        if (!cancelled) dispatch({ type: 'LOADED', photos: [] })
      })
    return () => {
      cancelled = true
    }
  }, [])

  // 2. After every change, work out what changed. The reducer never mutates,
  //    so a photo whose object is new since the last render was edited or added,
  //    and a photo that disappeared was deleted. Changes are collected and
  //    written in one batch once things are quiet (see 3), not on every slider tick.
  const savedPhotos = useRef<Photo[] | null>(null)
  const pendingSaves = useRef(new Map<string, Photo>())
  const pendingDeletes = useRef(new Set<string>())
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  /** Writes everything collected so far to IndexedDB. */
  const flush = useCallback(() => {
    clearTimeout(saveTimer.current)
    const saves = [...pendingSaves.current.values()]
    const deletes = [...pendingDeletes.current]
    pendingSaves.current.clear()
    pendingDeletes.current.clear()
    if (saves.length === 0 && deletes.length === 0) return
    Promise.all([...saves.map(storage.savePhoto), storage.deletePhotos(deletes)]).catch((error) =>
      console.error('Could not save photos to IndexedDB', error),
    )
  }, [])

  useEffect(() => {
    if (!state.loaded) return
    const previous = savedPhotos.current
    savedPhotos.current = state.photos
    if (previous === null) return // first render after loading: nothing changed yet

    const previousById = new Map(previous.map((p) => [p.id, p]))
    const currentIds = new Set(state.photos.map((p) => p.id))
    // Only edit changes are frequent (slider drags) and safe to delay; uploads,
    // deletes, favorites and inspiration images are saved right away.
    let saveNow = false

    for (const photo of state.photos) {
      const before = previousById.get(photo.id)
      if (before === photo) continue
      pendingSaves.current.set(photo.id, photo) // a later change to the same photo replaces it
      pendingDeletes.current.delete(photo.id)
      const onlyEditsChanged =
        before !== undefined &&
        before.blob === photo.blob &&
        before.inspirationId === photo.inspirationId &&
        before.favorite === photo.favorite &&
        before.thumbnail === photo.thumbnail
      if (!onlyEditsChanged) saveNow = true
    }
    for (const photo of previous) {
      if (currentIds.has(photo.id)) continue
      pendingSaves.current.delete(photo.id)
      pendingDeletes.current.add(photo.id)
      saveNow = true
    }

    clearTimeout(saveTimer.current)
    if (saveNow) flush()
    else saveTimer.current = setTimeout(flush, SAVE_DELAY_MS)
  }, [state, flush])

  // 3. When the tab is hidden, reloaded or closed: back up pending edits to
  //    localStorage (always completes) and start the IndexedDB write (may be
  //    cut off by the unload). `pagehide` covers reload/close; `visibilitychange`
  //    covers switching apps on mobile, where pagehide may never fire.
  useEffect(() => {
    const saveBeforeLeaving = () => {
      storage.backupEdits([...pendingSaves.current.values()])
      flush()
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') saveBeforeLeaving()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('pagehide', saveBeforeLeaving)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pagehide', saveBeforeLeaving)
      flush()
    }
  }, [flush])

  // 4. Make a thumbnail for every photo that has none: new uploads, and photos
  //    saved before thumbnails existed. The render worker handles them one at
  //    a time in the background; each is saved with its photo.
  //    Files that can't be decoded are remembered (until reload) so the UI can
  //    say so, and so they aren't retried on every change.
  const thumbnailsInProgress = useRef(new Set<string>())
  const [unreadable, setUnreadable] = useState<ReadonlySet<string>>(() => new Set())
  useEffect(() => {
    for (const photo of state.photos) {
      const skip = photo.thumbnail || unreadable.has(photo.id)
      if (skip || thumbnailsInProgress.current.has(photo.id)) continue
      thumbnailsInProgress.current.add(photo.id)
      renderInWorker(photo.blob, DEFAULT_EDITS, { maxSize: THUMBNAIL_SIZE })
        .then((thumbnail) => dispatch({ type: 'SET_THUMBNAIL', id: photo.id, thumbnail }))
        .catch((error) => {
          console.error(`Could not make a thumbnail for ${photo.name}`, error)
          setUnreadable((ids) => new Set(ids).add(photo.id))
        })
        .finally(() => thumbnailsInProgress.current.delete(photo.id))
    }
  }, [state.photos, unreadable])

  const value: PhotoContextValue = {
    photos: state.photos,
    loaded: state.loaded,
    addPhotos: (files) => dispatch({ type: 'ADD', photos: files.map(createPhoto) }),
    deletePhotos: (ids) => dispatch({ type: 'DELETE', ids }),
    setFavorite: (ids, favorite) => dispatch({ type: 'SET_FAVORITE', ids, favorite }),
    updateEdits: (ids, changes, options) =>
      dispatch({
        type: 'UPDATE_EDITS',
        ids,
        changes,
        at: Date.now(),
        separateStep: options?.separateStep,
      }),
    undo: (ids) => dispatch({ type: 'UNDO', ids }),
    redo: (ids) => dispatch({ type: 'REDO', ids }),
    canUndo: (id) => (state.history[id]?.past.length ?? 0) > 0,
    canRedo: (id) => (state.history[id]?.future.length ?? 0) > 0,
    setInspiration: (id, inspirationId) => dispatch({ type: 'SET_INSPIRATION', id, inspirationId }),
    isUnreadable: (id) => unreadable.has(id),
  }

  return <PhotoContext.Provider value={value}>{children}</PhotoContext.Provider>
}
