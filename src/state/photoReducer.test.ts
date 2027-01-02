import { describe, expect, it } from 'vitest'
import { DEFAULT_EDITS } from '../lib/edits'
import type { Photo } from '../lib/photo'
import { initialPhotoState, photoReducer, type PhotoState } from './photoReducer'

function makePhoto(id: string): Photo {
  return {
    id,
    name: `${id}.jpg`,
    blob: new Blob(),
    favorite: false,
    edits: DEFAULT_EDITS,
    createdAt: 0,
  }
}

const loaded: PhotoState = photoReducer(initialPhotoState, {
  type: 'LOADED',
  photos: [makePhoto('a'), makePhoto('b'), makePhoto('c')],
})

describe('photoReducer', () => {
  it('loads photos and marks state as loaded', () => {
    expect(loaded.loaded).toBe(true)
    expect(loaded.photos.map((p) => p.id)).toEqual(['a', 'b', 'c'])
  })

  it('keeps photos sorted by name, numbers in numeric order', () => {
    const added = ['IMG_10', 'd', 'IMG_2', 'B'].map(makePhoto)
    const next = photoReducer(loaded, { type: 'ADD', photos: added })
    expect(next.photos.map((p) => p.id)).toEqual(['a', 'b', 'B', 'c', 'd', 'IMG_2', 'IMG_10'])

    const reloaded = photoReducer(initialPhotoState, { type: 'LOADED', photos: added })
    expect(reloaded.photos.map((p) => p.id)).toEqual(['B', 'd', 'IMG_2', 'IMG_10'])
  })

  it('deletes only the given ids', () => {
    const next = photoReducer(loaded, { type: 'DELETE', ids: ['a', 'c'] })
    expect(next.photos.map((p) => p.id)).toEqual(['b'])
  })

  it('sets favorite on several photos at once', () => {
    const next = photoReducer(loaded, { type: 'SET_FAVORITE', ids: ['a', 'b'], favorite: true })
    expect(next.photos.map((p) => p.favorite)).toEqual([true, true, false])
  })

  it('merges edit changes and keeps untouched photos identical', () => {
    const next = photoReducer(loaded, {
      type: 'UPDATE_EDITS',
      at: 0,
      ids: ['b'],
      changes: { exposure: 1 },
    })
    expect(next.photos[1].edits.exposure).toBe(1)
    expect(next.photos[1].edits.contrast).toBe(0)
    // Same object identity = PhotoProvider knows not to re-save it.
    expect(next.photos[0]).toBe(loaded.photos[0])
    // The shared defaults must never be mutated.
    expect(DEFAULT_EDITS.exposure).toBe(0)
  })

  it('clears inspiration links to deleted photos', () => {
    const linked = photoReducer(loaded, { type: 'SET_INSPIRATION', id: 'a', inspirationId: 'b' })
    const next = photoReducer(linked, { type: 'DELETE', ids: ['b'] })
    expect(next.photos[0].inspirationId).toBeUndefined()
  })

  it('sets and removes the inspiration of one photo', () => {
    const withInspiration = photoReducer(loaded, {
      type: 'SET_INSPIRATION',
      id: 'a',
      inspirationId: 'c',
    })
    expect(withInspiration.photos[0].inspirationId).toBe('c')
    expect(withInspiration.photos[1]).toBe(loaded.photos[1])
    const removed = photoReducer(withInspiration, {
      type: 'SET_INSPIRATION',
      id: 'a',
      inspirationId: undefined,
    })
    expect(removed.photos[0].inspirationId).toBeUndefined()
  })

  it('sets the thumbnail of one photo only', () => {
    const thumbnail = new Blob(['jpeg'])
    const next = photoReducer(loaded, { type: 'SET_THUMBNAIL', id: 'b', thumbnail })
    expect(next.photos[1].thumbnail).toBe(thumbnail)
    expect(next.photos[0]).toBe(loaded.photos[0])
  })

  it('keeps a separateStep change its own undo step, even right after the same setting', () => {
    const edit = (state: PhotoState, exposure: number, separateStep?: boolean) =>
      photoReducer(state, {
        type: 'UPDATE_EDITS',
        at: 0,
        ids: ['a'],
        changes: { exposure },
        separateStep,
      })
    const undo = (state: PhotoState) => photoReducer(state, { type: 'UNDO', ids: ['a'] })
    const exposure = (state: PhotoState) => state.photos[0].edits.exposure

    const merged = edit(edit(loaded, 1), 2) // like a slider drag: one step
    expect(exposure(undo(merged))).toBe(0)
    const separate = edit(edit(loaded, 1, true), 2, true)
    expect(exposure(undo(separate))).toBe(1)
  })

  it('undoes and redoes edits per photo, and forgets history of deleted photos', () => {
    const edited = photoReducer(loaded, {
      type: 'UPDATE_EDITS',
      ids: ['a', 'b'],
      changes: { exposure: 1 },
      at: 0,
    })
    const undone = photoReducer(edited, { type: 'UNDO', ids: ['a'] })
    expect(undone.photos[0].edits.exposure).toBe(0)
    expect(undone.photos[1].edits.exposure).toBe(1) // b untouched
    const redone = photoReducer(undone, { type: 'REDO', ids: ['a'] })
    expect(redone.photos[0].edits.exposure).toBe(1)
    expect(photoReducer(redone, { type: 'UNDO', ids: ['c'] }).photos[2]).toBe(redone.photos[2])
    expect(photoReducer(redone, { type: 'DELETE', ids: ['a'] }).history.a).toBeUndefined()
  })
})
