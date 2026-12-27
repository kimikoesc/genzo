import { useEffect, useState } from 'react'

export type Theme = 'dark' | 'light'

/** localStorage key. index.html reads the same key to avoid a flash on load. */
const STORAGE_KEY = 'genzo-theme'

/** Saved choice first, then the OS preference, then dark. */
function getInitialTheme(): Theme {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === 'dark' || saved === 'light') return saved
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

/**
 * Current theme plus a toggle. Applies the theme as <html data-theme="...">,
 * which switches the CSS variables in theme.css, and remembers the choice.
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(STORAGE_KEY, theme)
  }, [theme])

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))

  return { theme, toggleTheme }
}
