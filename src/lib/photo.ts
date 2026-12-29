import { DEFAULT_EDITS, type Edits } from './edits'

/** One photo in the library, exactly as it is stored in IndexedDB. */
export interface Photo {
  id: string
  name: string
  /** The original file. Never modified; edits are applied when rendering. */
  blob: Blob
  /**
   * Small JPEG of the original (no edits), made once after upload by
   * PhotoProvider. The grid and filmstrip show this instead of decoding the
   * full-size photo, which takes ~100 ms and ~100 MB of memory per 24 MP image.
   */
  thumbnail?: Blob
  /** Id of another library photo used as the reference in the inspiration compare view. */
  inspirationId?: string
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
