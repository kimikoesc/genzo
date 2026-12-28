import { useEffect, useState } from 'react'
import { loadPixels } from '../../lib/loadImage'
import type { PixelData } from '../../lib/pipeline/types'

/**
 * Decodes a photo into downscaled preview pixels. Returns null while loading.
 * The result is stored together with its blob, so after switching photos the
 * old pixels are never shown with the new photo's edits.
 */
export function usePreviewPixels(blob: Blob): PixelData | null {
  const [loaded, setLoaded] = useState<{ blob: Blob; pixels: PixelData } | null>(null)

  useEffect(() => {
    let cancelled = false // ignore results that arrive after switching to another photo
    loadPixels(blob)
      .then((pixels) => {
        if (!cancelled) setLoaded({ blob, pixels })
      })
      .catch((error) => console.error('Could not decode photo', error))
    return () => {
      cancelled = true
    }
  }, [blob])

  return loaded?.blob === blob ? loaded.pixels : null
}
