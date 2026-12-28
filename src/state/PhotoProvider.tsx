import { useEffect, useReducer, useRef, type ReactNode } from 'react'
import { createPhoto, type Photo } from '../lib/photo'
import * as storage from '../lib/storage'
import { PhotoContext, type PhotoContextValue } from './photoContext'
import { initialPhotoState, photoReducer } from './photoReducer'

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

  // 2. After every change, save only what changed. The reducer never mutates,
  //    so a photo whose object is new since the last render was edited or added,
  //    and a photo that disappeared was deleted.
  const savedPhotos = useRef<Photo[] | null>(null)
  useEffect(() => {
    if (!state.loaded) return
    const previous = savedPhotos.current
    savedPhotos.current = state.photos
    if (previous === null) return // first render after loading: nothing changed yet

    const previousById = new Map(previous.map((p) => [p.id, p]))
    const currentIds = new Set(state.photos.map((p) => p.id))

    const changed = state.photos.filter((p) => previousById.get(p.id) !== p)
    const deletedIds = previous.filter((p) => !currentIds.has(p.id)).map((p) => p.id)

    // shortcut: saves on every change, incl. each slider tick; debounce in step 18 if it lags.
    Promise.all([...changed.map(storage.savePhoto), storage.deletePhotos(deletedIds)]).catch(
      (error) => console.error('Could not save photos to IndexedDB', error),
    )
  }, [state])

  const value: PhotoContextValue = {
    photos: state.photos,
    loaded: state.loaded,
    addPhotos: (files) => dispatch({ type: 'ADD', photos: files.map(createPhoto) }),
    deletePhotos: (ids) => dispatch({ type: 'DELETE', ids }),
    setFavorite: (ids, favorite) => dispatch({ type: 'SET_FAVORITE', ids, favorite }),
    updateEdits: (ids, changes) => dispatch({ type: 'UPDATE_EDITS', ids, changes }),
    setInspiration: (id, blob) => dispatch({ type: 'SET_INSPIRATION', id, blob }),
  }

  return <PhotoContext.Provider value={value}>{children}</PhotoContext.Provider>
}
