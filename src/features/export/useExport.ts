import { useState } from 'react'
import { downloadBlob } from '../../lib/download'
import type { Photo } from '../../lib/photo'
import { exportFileName } from '../../lib/render'
import { renderInWorker } from '../../lib/renderClient'

/**
 * Exports photos at full resolution with their edits, one at a time (each
 * full-size render needs a lot of memory), and downloads each as a JPEG.
 * `progress` is null when idle, otherwise how many are done out of how many.
 */
export function useExport() {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)

  const exportPhotos = async (photos: Photo[]) => {
    if (progress || photos.length === 0) return // one export at a time
    setProgress({ done: 0, total: photos.length })
    try {
      for (const [index, photo] of photos.entries()) {
        const jpeg = await renderInWorker(photo.blob, photo.edits)
        downloadBlob(jpeg, exportFileName(photo.name))
        setProgress({ done: index + 1, total: photos.length })
      }
    } catch (error) {
      console.error('Export failed', error)
      window.alert('Export failed. The photo may be too large for this browser.')
    } finally {
      setProgress(null)
    }
  }

  /** Button text while busy, e.g. "Saving 2/5…". */
  const progressLabel = progress && `Saving ${progress.done + 1}/${progress.total}…`

  return { exportPhotos, exporting: progress !== null, progressLabel }
}
