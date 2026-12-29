import type { Edits } from './edits'
import { pastableEdits } from './editsClipboard'

/** A saved look: color and tone settings to apply to other photos. */
export interface Preset {
  id: string
  name: string
  /** Same keys as pasted edits: everything except crop, rotation and straighten. */
  edits: Partial<Edits>
}

/** Makes a preset from a photo's edits, leaving out its framing like paste does. */
export function createPreset(name: string, edits: Edits): Preset {
  return { id: crypto.randomUUID(), name: name.trim(), edits: pastableEdits(edits) }
}

/**
 * Reads saved presets. They come from localStorage, which can hold anything
 * (an older format, a hand edit), so entries that don't look like presets are
 * skipped instead of breaking the app.
 */
export function parsePresets(json: string | null): Preset[] {
  if (!json) return []
  try {
    const value: unknown = JSON.parse(json)
    if (!Array.isArray(value)) return []
    return value.filter(
      (p): p is Preset =>
        typeof p?.id === 'string' &&
        typeof p.name === 'string' &&
        typeof p.edits === 'object' &&
        p.edits !== null,
    )
  } catch {
    return []
  }
}
