import { useEffect, useState } from 'react'
import { downloadBlob } from '../../lib/download'
import { exportFileName, parseExportSettings, type ExportSettings } from '../../lib/exportSettings'
import type { Photo } from '../../lib/photo'
import { renderInWorker } from '../../lib/renderClient'
import { ExportDialog } from './ExportDialog'

const SETTINGS_KEY = 'genzo-export-settings'

/**
 * Exporting, for both the Develop Export button and the Library Save button.
 * `openExport` shows the settings dialog; render `exportDialog` somewhere in
 * the view. Photos then render one at a time (a full-size render needs a lot
 * of memory) and download as they finish. The settings are remembered.
 */
export function useExport() {
  const [settings, setSettings] = useState(() =>
    parseExportSettings(localStorage.getItem(SETTINGS_KEY)),
  )
  useEffect(() => localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)), [settings])

  /** Photos waiting for the dialog's answer, or null when it's closed. */
  const [asking, setAsking] = useState<Photo[] | null>(null)
  /** Null when idle, otherwise how many are done out of how many. */
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)

  const exportPhotos = async (photos: Photo[], chosen: ExportSettings) => {
    setSettings(chosen)
    setAsking(null)
    setProgress({ done: 0, total: photos.length })
    try {
      for (const [index, photo] of photos.entries()) {
        const file = await renderInWorker(photo.blob, photo.edits, {
          maxSize: chosen.maxSize ?? Infinity,
          type: chosen.format === 'png' ? 'image/png' : 'image/jpeg',
          quality: chosen.quality / 100,
        })
        downloadBlob(file, exportFileName(photo.name, chosen.format))
        setProgress({ done: index + 1, total: photos.length })
      }
    } catch (error) {
      console.error('Export failed', error)
      window.alert('Export failed. The photo may be too large for this browser.')
    } finally {
      setProgress(null)
    }
  }

  const openExport = (photos: Photo[]) => {
    if (progress || photos.length === 0) return // one export at a time
    setAsking(photos)
  }

  const exportDialog = asking && (
    <ExportDialog
      count={asking.length}
      settings={settings}
      onExport={(chosen) => exportPhotos(asking, chosen)}
      onCancel={() => setAsking(null)}
    />
  )

  /** Button text while busy, e.g. "Saving 2/5…". */
  const progressLabel = progress && `Saving ${progress.done + 1}/${progress.total}…`

  return { openExport, exportDialog, exporting: progress !== null, progressLabel }
}
