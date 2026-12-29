import { Logo } from './components/Logo'
import { useState } from 'react'
import { Button, SegmentedControl } from './components/ui'
import { EditorView } from './features/editor/EditorView'
import { LibraryView } from './features/library/LibraryView'
import { UploadButton } from './features/library/UploadButton'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { useTheme } from './hooks/useTheme'
import type { Edits } from './lib/edits'
import type { EditsClipboard } from './lib/editsClipboard'
import { usePresets } from './hooks/usePresets'
import { usePhotos } from './state/photoContext'
import styles from './App.module.scss'

type View = 'library' | 'develop'

/**
 * Root component: header with Library / Develop tabs, then the current view.
 * Like Lightroom, Develop always shows the "active" photo: the one last clicked
 * in the library or the filmstrip (or the first photo if none was clicked yet).
 */
function App() {
  const { theme, toggleTheme } = useTheme()
  const { photos } = usePhotos()

  const [view, setView] = useState<View>('library')
  const [activeId, setActiveId] = useState<string | null>(null)
  // Looked up every render, so deleting the active photo falls back to the first one.
  const activePhoto = photos.find((p) => p.id === activeId) ?? photos[0]

  // Copied edits live here so Library and Develop share one clipboard.
  const [copiedEdits, setCopiedEdits] = useState<Edits | null>(null)
  const clipboard: EditsClipboard = { copied: copiedEdits, copy: setCopiedEdits }
  const presets = usePresets()

  // Lightroom's module keys: G = grid (Library), D = Develop.
  useKeyboardShortcuts({ g: () => setView('library'), d: () => setView('develop') })

  const openInDevelop = (id: string) => {
    setActiveId(id)
    setView('develop')
  }

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <h1 className={styles.title}>
          <Logo />
        </h1>
        <div className={styles.tabs}>
          <SegmentedControl
            label="Module"
            value={view}
            onChange={setView}
            options={[
              { value: 'library', label: 'Library' },
              { value: 'develop', label: 'Develop' },
            ]}
          />
        </div>
        <div className={styles.actions}>
          <UploadButton />
          <Button variant="ghost" onClick={toggleTheme}>
            {theme === 'dark' ? 'Light' : 'Dark'} mode
          </Button>
        </div>
      </header>

      {/* The library stays mounted while hidden, so its selection and filter survive tab switches. */}
      <div className={styles.view} hidden={view !== 'library'}>
        <LibraryView
          active={view === 'library'}
          onActivatePhoto={setActiveId}
          onOpenPhoto={openInDevelop}
          clipboard={clipboard}
          presets={presets}
        />
      </div>

      {view === 'develop' &&
        (activePhoto ? (
          <EditorView
            photo={activePhoto}
            onSelectPhoto={setActiveId}
            clipboard={clipboard}
            presets={presets}
          />
        ) : (
          <p className={styles.empty}>Upload photos in the Library to start developing.</p>
        ))}
    </div>
  )
}

export default App
