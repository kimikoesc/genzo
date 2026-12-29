import { useEffect, useState } from 'react'
import { loadPixels } from '../../lib/loadImage'
import type { SourceImage } from '../../lib/pipeline/types'

/**
 * Recently decoded previews, so going back to a photo is instant instead of
 * decoding it again (~100 ms for a 24 MP JPEG, seconds for RAW). Each entry is ~7 MB (~20 MB for RAW), so only
 * the last few are kept. A Map remembers insertion order: the first key is the oldest.
 */
const CACHE_SIZE = 6
const cache = new Map<Blob, SourceImage>()

function remember(blob: Blob, pixels: SourceImage) {
  cache.delete(blob) // re-insert so it counts as the newest
  cache.set(blob, pixels)
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value!)
}

/**
 * Decodes a photo into downscaled preview pixels. Returns null while loading.
 * The result is stored together with its blob, so after switching photos the
 * old pixels are never shown with the new photo's edits.
 */
export function usePreviewPixels(blob: Blob): SourceImage | null {
  const [loaded, setLoaded] = useState<{ blob: Blob; pixels: SourceImage } | null>(null)
  const cached = cache.get(blob)

  useEffect(() => {
    const hit = cache.get(blob)
    if (hit) {
      remember(blob, hit) // mark as recently used
      return
    }
    let cancelled = false // ignore results that arrive after switching to another photo
    loadPixels(blob)
      .then((pixels) => {
        remember(blob, pixels)
        if (!cancelled) setLoaded({ blob, pixels })
      })
      .catch((error) => console.error('Could not decode photo', error))
    return () => {
      cancelled = true
    }
  }, [blob])

  if (cached) return cached
  return loaded?.blob === blob ? loaded.pixels : null
}
