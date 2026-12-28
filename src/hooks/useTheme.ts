import { useEffect } from 'react'
import { useStoredState } from './useStoredState'

export type Theme = 'dark' | 'light'

/** localStorage key. index.html reads the same key to avoid a flash on load. */
const STORAGE_KEY = 'genzo-theme'

/** Without a saved choice, follow the OS setting. */
const osTheme = (): Theme =>
  window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'

/**
 * Current theme plus a toggle. Applies the theme as <html data-theme="...">,
 * which switches the CSS variables in theme.css, and remembers the choice.
 */
export function useTheme() {
  const [theme, setTheme] = useStoredState<Theme>(STORAGE_KEY, ['dark', 'light'], osTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))

  return { theme, toggleTheme }
}
