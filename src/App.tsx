import { BlobImage, Button } from './components/ui'
import { UploadButton } from './features/library/UploadButton'
import { UploadDropzone } from './features/library/UploadDropzone'
import { useTheme } from './hooks/useTheme'
import { usePhotos } from './state/photoContext'
import styles from './App.module.scss'

/**
 * Root component: app header plus the library area.
 * The simple thumbnail list below becomes the full PhotoGrid in step 5.
 */
function App() {
  const { theme, toggleTheme } = useTheme()
  const { photos, loaded } = usePhotos()

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <h1 className={styles.title}>genzo</h1>
        <UploadButton />
        <Button variant="ghost" onClick={toggleTheme}>
          {theme === 'dark' ? 'Light' : 'Dark'} mode
        </Button>
      </header>

      <UploadDropzone>
        {!loaded ? null : photos.length === 0 ? (
          <p className={styles.empty}>Drag photos here or click "Upload photos" to get started.</p>
        ) : (
          <div className={styles.thumbnails}>
            {photos.map((photo) => (
              <BlobImage key={photo.id} blob={photo.blob} alt={photo.name} />
            ))}
          </div>
        )}
      </UploadDropzone>
    </div>
  )
}

export default App
