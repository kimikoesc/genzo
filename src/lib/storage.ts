/**
 * Persistence layer: stores photos in the browser's IndexedDB so they survive reloads.
 * IndexedDB (not localStorage) because it can hold large binary Blobs.
 * idb-keyval is a tiny wrapper that turns IndexedDB into a simple key-value store.
 */
import { createStore, delMany, set, values } from 'idb-keyval'
import type { Photo } from './photo'

// Database "genzo", object store "photos". Each photo is stored under its id.
const photoStore = createStore('genzo', 'photos')

export async function loadPhotos(): Promise<Photo[]> {
  const photos = await values<Photo>(photoStore)
  return photos.sort((a, b) => a.createdAt - b.createdAt)
}

export function savePhoto(photo: Photo): Promise<void> {
  return set(photo.id, photo, photoStore)
}

export function deletePhotos(ids: string[]): Promise<void> {
  return delMany(ids, photoStore)
}
