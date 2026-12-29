/**
 * Persistence layer: stores photos in the browser's IndexedDB so they survive reloads.
 * IndexedDB (not localStorage) because it can hold large binary Blobs.
 * idb-keyval is a tiny wrapper that turns IndexedDB into a simple key-value store.
 */
import { createStore, delMany, set, values } from 'idb-keyval'
import { DEFAULT_EDITS, type Edits } from './edits'
import type { Photo } from './photo'

// Database "genzo", object store "photos". Each photo is stored under its id.
const photoStore = createStore('genzo', 'photos')

export async function loadPhotos(): Promise<Photo[]> {
  const stored = await values<Photo>(photoStore)
  const photos = await restoreEditsBackup(await dropUploadedInspirations(stored))
  return photos.map(withAllEdits).sort((a, b) => a.createdAt - b.createdAt)
}

/**
 * Photos saved by an older version lack settings added since (e.g. the Detail
 * panel). Filling them in with their defaults keeps sliders and the pipeline
 * from seeing `undefined`. Saved for real with the photo's next edit.
 */
function withAllEdits(photo: Photo): Photo {
  return { ...photo, edits: { ...DEFAULT_EDITS, ...photo.edits } }
}

export function savePhoto(photo: Photo): Promise<void> {
  return set(photo.id, photo, photoStore)
}

export function deletePhotos(ids: string[]): Promise<void> {
  return delMany(ids, photoStore)
}

/**
 * Last-resort save for edits made just before the page closes.
 *
 * Edits are written to IndexedDB in batches (see PhotoProvider), and browsers
 * abort IndexedDB writes still running when a page unloads. localStorage is
 * synchronous, so a write made while the page closes always completes. It only
 * holds small edit objects; images stay in IndexedDB.
 */
const EDITS_BACKUP_KEY = 'genzo-unsaved-edits'

export function backupEdits(photos: Photo[]): void {
  if (photos.length === 0) return
  const editsById = Object.fromEntries(photos.map((p) => [p.id, p.edits]))
  localStorage.setItem(EDITS_BACKUP_KEY, JSON.stringify(editsById))
}

/** Applies a leftover backup to the loaded photos, saves them properly, and clears it. */
async function restoreEditsBackup(photos: Photo[]): Promise<Photo[]> {
  const raw = localStorage.getItem(EDITS_BACKUP_KEY)
  if (!raw) return photos

  let editsById: Record<string, Edits> = {}
  try {
    editsById = JSON.parse(raw)
  } catch {
    // A corrupt backup is ignored; the IndexedDB copy is still valid.
  }
  const restored = photos.map((p) => (editsById[p.id] ? { ...p, edits: editsById[p.id] } : p))
  await Promise.all(restored.filter((p) => editsById[p.id]).map(savePhoto))
  localStorage.removeItem(EDITS_BACKUP_KEY) // only after the IndexedDB writes succeeded
  return restored
}

/**
 * Inspiration images used to be separate uploads stored on the photo
 * (`inspirationBlob`); now an inspiration is another library photo. Removes
 * the old images so they stop taking up space.
 */
async function dropUploadedInspirations(photos: Photo[]): Promise<Photo[]> {
  type OldPhoto = Photo & { inspirationBlob?: Blob }
  const old = (photos as OldPhoto[]).filter((p) => p.inspirationBlob !== undefined)
  if (old.length === 0) return photos
  const cleaned = old.map((p) => ({ ...p, inspirationBlob: undefined }))
  await Promise.all(cleaned.map(savePhoto))
  const cleanedById = new Map(cleaned.map((p) => [p.id, p]))
  return photos.map((p) => cleanedById.get(p.id) ?? p)
}
