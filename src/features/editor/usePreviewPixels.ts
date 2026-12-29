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
 * Decodes a photo into downscaled preview pixels. `pixels` is null while
 * loading, and `failed` is true when the file can't be decoded (e.g. a RAW
 * format LibRaw doesn't support). The result is stored together with its
 * blob, so after switching photos the old pixels are never shown with the new
 * photo's edits.
 */
export function usePreviewPixels(blob: Blob): { pixels: SourceImage | null; failed: boolean } {
  const [loaded, setLoaded] = useState<{ blob: Blob; pixels: SourceImage | null } | null>(null)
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
      .catch((error) => {
        console.error('Could not decode photo', error)
        if (!cancelled) setLoaded({ blob, pixels: null })
      })
    return () => {
      cancelled = true
    }
  }, [blob])

  if (cached) return { pixels: cached, failed: false }
  if (loaded?.blob !== blob) return { pixels: null, failed: false } // still loading
  return { pixels: loaded.pixels, failed: loaded.pixels === null }
}
