import { DEFAULT_EDITS, type Edits } from './edits'

/** One photo in the library, exactly as it is stored in IndexedDB. */
export interface Photo {
  id: string
  name: string
  /** The original file. Never modified; edits are applied when rendering. */
  blob: Blob
  /** Optional reference image for the "original vs inspiration" compare view. */
  inspirationBlob?: Blob
  favorite: boolean
  edits: Edits
  /** Unix time in ms, used to sort the library. */
  createdAt: number
}

/** Wraps an uploaded file in a new Photo with no edits. */
export function createPhoto(file: File): Photo {
  return {
    id: crypto.randomUUID(),
    name: file.name,
    blob: file,
    favorite: false,
    edits: DEFAULT_EDITS,
    createdAt: Date.now(),
  }
}
