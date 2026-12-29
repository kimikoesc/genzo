/**
 * Camera RAW file extensions. Browsers can't show these, and they often have
 * an empty MIME type, so they are recognized by name and decoded with LibRaw
 * (see raw.ts).
 */
export const RAW_EXTENSIONS = [
  'arw',
  'cr2',
  'cr3',
  'crw',
  'dng',
  'erf',
  'kdc',
  'mos',
  'mrw',
  'nef',
  'nrw',
  'orf',
  'pef',
  'raf',
  'raw',
  'rw2',
  'rwl',
  'sr2',
  'srf',
  'srw',
  '3fr',
  'x3f',
]

/** For a file input's `accept`: any image, plus RAW files by extension. */
export const ACCEPTED_FILE_TYPES = ['image/*', ...RAW_EXTENSIONS.map((ext) => `.${ext}`)].join(',')

export function isRawFileName(name: string): boolean {
  const extension = name.split('.').pop()?.toLowerCase() ?? ''
  return RAW_EXTENSIONS.includes(extension)
}

/** A photo's original is the uploaded File, which keeps its name (also through IndexedDB). */
export function isRawBlob(blob: Blob): boolean {
  return blob instanceof File && isRawFileName(blob.name)
}

/** Keeps only files genzo can open: anything the browser decodes as an image, plus RAW files. */
export function imageFilesFrom(files: FileList | null): File[] {
  return Array.from(files ?? []).filter(
    (file) => file.type.startsWith('image/') || isRawFileName(file.name),
  )
}
