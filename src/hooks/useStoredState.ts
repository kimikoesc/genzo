import { useEffect, useState } from 'react'

/**
 * Like useState, but the value is saved in localStorage and restored on the
 * next visit. Only values listed in `allowed` are accepted, so a stale or
 * hand-edited entry falls back to the default instead of breaking the UI.
 */
export function useStoredState<T extends string>(
  key: string,
  allowed: readonly T[],
  getDefault: () => T,
) {
  const [value, setValue] = useState<T>(() => {
    const saved = localStorage.getItem(key)
    return allowed.includes(saved as T) ? (saved as T) : getDefault()
  })

  useEffect(() => localStorage.setItem(key, value), [key, value])

  return [value, setValue] as const
}
