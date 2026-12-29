import { useEffect, useState } from 'react'
import type { Edits } from '../lib/edits'
import { createPreset, parsePresets, type Preset } from '../lib/presets'

const STORAGE_KEY = 'genzo-presets'

export interface Presets {
  presets: Preset[]
  /** Saves the look of `edits` under `name`; a preset with the same name is replaced. */
  savePreset: (name: string, edits: Edits) => void
  deletePreset: (id: string) => void
}

/**
 * Saved presets, kept in localStorage (they're small JSON, unlike photos).
 * App owns them, so the Library and Develop views share one list.
 */
export function usePresets(): Presets {
  const [presets, setPresets] = useState(() => parsePresets(localStorage.getItem(STORAGE_KEY)))

  useEffect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(presets)), [presets])

  return {
    presets,
    savePreset: (name, edits) => {
      const preset = createPreset(name, edits)
      setPresets((list) => [...list.filter((p) => p.name !== preset.name), preset])
    },
    deletePreset: (id) => setPresets((list) => list.filter((p) => p.id !== id)),
  }
}
