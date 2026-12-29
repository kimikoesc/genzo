import type { Swatch } from '../../components/ui'
import { useStoredState } from '../../hooks/useStoredState'

export type PreviewBackground = 'theme' | 'black' | 'dark' | 'gray' | 'light' | 'white'

/** Colors to judge a photo against, like Lightroom's background options. */
export const PREVIEW_BACKGROUNDS: Swatch<PreviewBackground>[] = [
  // 'theme' (the stored value) is a neutral gray that follows light/dark mode.
  { value: 'theme', label: 'Neutral', color: 'var(--color-stage)' },
  { value: 'black', label: 'Black', color: '#000' },
  { value: 'dark', label: 'Dark gray', color: '#2b2b2b' },
  { value: 'gray', label: 'Middle gray', color: '#808080' },
  { value: 'light', label: 'Light gray', color: '#d9d9d9' },
  { value: 'white', label: 'White', color: '#fff' },
]

/** The background behind the photo in Develop, remembered between visits. */
export function usePreviewBackground() {
  const [background, setBackground] = useStoredState<PreviewBackground>(
    'genzo-preview-background',
    PREVIEW_BACKGROUNDS.map((b) => b.value),
    () => 'theme',
  )
  const color = PREVIEW_BACKGROUNDS.find((b) => b.value === background)!.color
  return { background, setBackground, color }
}
