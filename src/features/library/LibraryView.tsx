import { useState } from 'react'
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts'
import { DEFAULT_EDITS } from '../../lib/edits'
import { pastableEdits, type EditsClipboard } from '../../lib/editsClipboard'
import { EditActions } from '../editor/EditActions'
import { HistoryActions } from '../editor/HistoryActions'
import { useExport } from '../export/useExport'
import { usePhotos } from '../../state/photoContext'
import type { Presets } from '../../hooks/usePresets'
import { PresetSelect } from '../presets/PresetSelect'
import { LibraryToolbar, type LibraryFilter } from './LibraryToolbar'
import { PhotoGrid } from './PhotoGrid'
import { UploadDropzone } from './UploadDropzone'
import { useSelection } from './useSelection'
import styles from './LibraryView.module.scss'

/**
 * The photo library screen. Owns the filter and selection state and
 * connects the toolbar actions to the photo store.
 */
export interface LibraryViewProps {
  /** False while the Develop tab is showing; turns off the library's keyboard shortcuts. */
  active: boolean
  /** A photo was clicked: it becomes the photo shown in Develop. */
  onActivatePhoto: (id: string) => void
  /** A photo was double-clicked: open it in Develop right away. */
  onOpenPhoto: (id: string) => void
  clipboard: EditsClipboard
  presets: Presets
}

export function LibraryView({
  active,
  onActivatePhoto,
  onOpenPhoto,
  clipboard,
  presets,
}: LibraryViewProps) {
  const { photos, loaded, deletePhotos, setFavorite, updateEdits, undo, redo, canUndo, canRedo } =
    usePhotos()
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

  // Copy needs exactly one source photo; paste and reset apply to every selected photo.
  const handleCopy = () => clipboard.copy(selectedPhotos[0].edits)
  const handlePaste = () => {
    if (clipboard.copied) updateEdits(selection.selectedIds, pastableEdits(clipboard.copied))
  }
  const handleReset = () => {
    const count = selection.selectedIds.length
    if (!window.confirm(`Reset all edits on ${count} photo${count === 1 ? '' : 's'}?`)) return
    updateEdits(selection.selectedIds, DEFAULT_EDITS)
  }

  // Save = export the selected photos at full resolution, with their edits.
  const { openExport, exportDialog, exporting, progressLabel } = useExport()

  const hasSelection = selection.selectedIds.length > 0
  useKeyboardShortcuts(
    {
      'mod+a': selection.selectAll,
      escape: selection.clear,
      delete: () => hasSelection && handleDelete(),
      backspace: () => hasSelection && handleDelete(),
      'mod+c': () => selectedPhotos.length === 1 && handleCopy(),
      'mod+v': () => hasSelection && handlePaste(),
      'mod+z': () => undo(selection.selectedIds),
      'mod+shift+z': () => redo(selection.selectedIds),
      'mod+y': () => redo(selection.selectedIds),
    },
    active,
  )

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
        onSelect={(id, modifiers) => {
          selection.click(id, modifiers)
          onActivatePhoto(id)
        }}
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
        onFavorite={() => setFavorite(selection.selectedIds, !allSelectedAreFavorites)}
        onSave={() => openExport(selectedPhotos)}
        saving={exporting}
        saveLabel={progressLabel}
        onDelete={handleDelete}
        editActions={
          <>
            <HistoryActions
              onUndo={() => undo(selection.selectedIds)}
              onRedo={() => redo(selection.selectedIds)}
              canUndo={selection.selectedIds.some(canUndo)}
              canRedo={selection.selectedIds.some(canRedo)}
            />
            <EditActions
              onCopy={handleCopy}
              onPaste={handlePaste}
              onReset={handleReset}
              canCopy={selectedPhotos.length === 1}
              canPaste={clipboard.copied !== null && selectedPhotos.length > 0}
              canReset={selectedPhotos.length > 0}
            />
            <PresetSelect
              presets={presets.presets}
              onApply={(preset) => updateEdits(selection.selectedIds, preset.edits)}
              disabled={selectedPhotos.length === 0}
            />
          </>
        }
      />
      <UploadDropzone>{renderContent()}</UploadDropzone>
      {exportDialog}
    </>
  )
}
