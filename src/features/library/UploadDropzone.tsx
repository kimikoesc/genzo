import { useState, type DragEvent, type ReactNode } from 'react'
import { imageFilesFrom } from '../../lib/files'
import { usePhotos } from '../../state/photoContext'
import styles from './UploadDropzone.module.scss'

/**
 * Wraps an area so image files can be dragged and dropped onto it.
 * Shows a highlighted overlay while files are dragged over.
 */
export function UploadDropzone({ children }: { children: ReactNode }) {
  const { addPhotos } = usePhotos()
  const [isDragging, setIsDragging] = useState(false)

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault() // required, otherwise the browser opens the file instead of dropping it
    setIsDragging(true)
  }

  const handleDragLeave = (e: DragEvent) => {
    // dragleave also fires when moving onto a child element; only react when leaving the zone.
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDragging(false)
  }

  const handleDrop = (e: DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    addPhotos(imageFilesFrom(e.dataTransfer.files))
  }

  return (
    <div
      className={styles.dropzone}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className={styles.content}>{children}</div>
      {isDragging && <div className={styles.overlay}>Drop photos to import</div>}
    </div>
  )
}
