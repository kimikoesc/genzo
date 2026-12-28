import { useState } from 'react'
import { Button } from './components/ui'
import { EditorView } from './features/editor/EditorView'
import { LibraryView } from './features/library/LibraryView'
import { UploadButton } from './features/library/UploadButton'
import { useTheme } from './hooks/useTheme'
import { usePhotos } from './state/photoContext'
import styles from './App.module.scss'

/** Root component: app header plus the current view (library or editor). */
function App() {
  const { theme, toggleTheme } = useTheme()
  const { photos } = usePhotos()

  // The photo open in the editor; null shows the library.
  // shortcut: plain state instead of a router, so the browser back button and URLs don't change views.
  const [editingId, setEditingId] = useState<string | null>(null)
  // Looked up every render, so a deleted photo falls back to the library automatically.
  const editingPhoto = photos.find((p) => p.id === editingId)

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <h1 className={styles.title}>genzo</h1>
        <UploadButton />
        <Button variant="ghost" onClick={toggleTheme}>
          {theme === 'dark' ? 'Light' : 'Dark'} mode
        </Button>
      </header>

      {editingPhoto ? (
        <EditorView
          photo={editingPhoto}
          onOpenPhoto={setEditingId}
          onBack={() => setEditingId(null)}
        />
      ) : (
        <LibraryView onOpenPhoto={setEditingId} />
      )}
    </div>
  )
}

export default App
