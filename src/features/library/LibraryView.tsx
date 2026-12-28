import { useState } from 'react'
import { downloadBlob } from '../../lib/download'
import { usePhotos } from '../../state/photoContext'
import { LibraryToolbar, type LibraryFilter } from './LibraryToolbar'
import { PhotoGrid } from './PhotoGrid'
import { UploadDropzone } from './UploadDropzone'
import { useSelection } from './useSelection'
import styles from './LibraryView.module.scss'

/**
 * The photo library screen. Owns the filter and selection state and
 * connects the toolbar actions to the photo store.
 */
export function LibraryView({ onOpenPhoto }: { onOpenPhoto: (id: string) => void }) {
  const { photos, loaded, deletePhotos, setFavorite } = usePhotos()
  const [filter, setFilter] = useState<LibraryFilter>('all')

  const visiblePhotos = filter === 'favorites' ? photos.filter((p) => p.favorite) : photos
  const selection = useSelection(visiblePhotos.map((p) => p.id))
  const selectedPhotos = visiblePhotos.filter((p) => selection.isSelected(p.id))
  const allSelectedAreFavorites = selectedPhotos.every((p) => p.favorite)

  const handleFilterChange = (next: LibraryFilter) => {
    setFilter(next)
    selection.clear() // hidden photos shouldn't stay selected
  }

  const handleDelete = () => {
    const count = selection.selectedIds.length
    if (!window.confirm(`Delete ${count} photo${count === 1 ? '' : 's'}? This can't be undone.`)) {
      return
    }
    deletePhotos(selection.selectedIds)
    selection.clear()
  }

  // shortcut: downloads the original files; switches to the edited export in step 17.
  const handleSave = () => selectedPhotos.forEach((p) => downloadBlob(p.blob, p.name))

  const renderContent = () => {
    if (!loaded) return null
    if (photos.length === 0) {
      return (
        <p className={styles.empty}>Drag photos here or click "Upload photos" to get started.</p>
      )
    }
    if (visiblePhotos.length === 0) {
      return <p className={styles.empty}>No favorites yet. Click ☆ on a photo to add one.</p>
    }
    return (
      <PhotoGrid
        photos={visiblePhotos}
        isSelected={selection.isSelected}
        onSelect={selection.click}
        onToggleFavorite={(photo) => setFavorite([photo.id], !photo.favorite)}
        onOpen={onOpenPhoto}
      />
    )
  }

  return (
    <>
      <LibraryToolbar
        selectedCount={selection.selectedIds.length}
        totalCount={visiblePhotos.length}
        allSelectedAreFavorites={allSelectedAreFavorites}
        filter={filter}
        onFilterChange={handleFilterChange}
        onSelectAll={selection.selectAll}
        onClearSelection={selection.clear}
        onEdit={() => onOpenPhoto(selection.selectedIds[0])}
        onFavorite={() => setFavorite(selection.selectedIds, !allSelectedAreFavorites)}
        onSave={handleSave}
        onDelete={handleDelete}
      />
      <UploadDropzone>{renderContent()}</UploadDropzone>
    </>
  )
}
