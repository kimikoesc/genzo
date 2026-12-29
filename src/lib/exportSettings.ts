/** How exported photos are encoded and sized. Chosen in the export dialog, remembered between visits. */
export interface ExportSettings {
  format: 'jpeg' | 'png'
  /** JPEG quality, 50–100. PNG is lossless and ignores it. */
  quality: number
  /** Longest side in pixels; null = full resolution. Never upscales. */
  maxSize: number | null
}

export const DEFAULT_EXPORT_SETTINGS: ExportSettings = {
  format: 'jpeg',
  quality: 92,
  maxSize: null,
}

/** Size choices: full resolution, print/large screens, web, social media. */
export const EXPORT_SIZES = [null, 4096, 2048, 1080] as const

/**
 * Reads saved settings. localStorage can hold anything (an older format, a
 * hand edit), so each field falls back to its default if it isn't valid.
 */
export function parseExportSettings(json: string | null): ExportSettings {
  let saved: Partial<ExportSettings> = {}
  try {
    saved = JSON.parse(json ?? '{}') ?? {}
  } catch {
    // keep the defaults
  }
  const { format, quality, maxSize } = { ...DEFAULT_EXPORT_SETTINGS, ...saved }
  return {
    format: format === 'png' ? 'png' : 'jpeg',
    quality: typeof quality === 'number' ? Math.min(Math.max(Math.round(quality), 50), 100) : 92,
    maxSize: (EXPORT_SIZES as readonly (number | null)[]).includes(maxSize) ? maxSize : null,
  }
}

/** "beach.png" → "beach-edited.jpg" (or .png) */
export function exportFileName(originalName: string, format: ExportSettings['format']): string {
  const base = originalName.replace(/\.[^.]+$/, '')
  return `${base}-edited.${format === 'png' ? 'png' : 'jpg'}`
}
