/**
 * Keeps only files the browser can decode as images (JPEG, PNG, WebP, HEIC on Safari...).
 * shortcut: RAW files usually have an empty MIME type and are skipped; handle them with the RAW decoder step.
 */
export function imageFilesFrom(files: FileList | null): File[] {
  return Array.from(files ?? []).filter((file) => file.type.startsWith('image/'))
}
