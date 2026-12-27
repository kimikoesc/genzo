import { Button } from './components/ui'
import { LibraryView } from './features/library/LibraryView'
import { UploadButton } from './features/library/UploadButton'
import { useTheme } from './hooks/useTheme'
import styles from './App.module.scss'

/** Root component: app header plus the current view (only the library for now). */
function App() {
  const { theme, toggleTheme } = useTheme()

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <h1 className={styles.title}>genzo</h1>
        <UploadButton />
        <Button variant="ghost" onClick={toggleTheme}>
          {theme === 'dark' ? 'Light' : 'Dark'} mode
        </Button>
      </header>

      <LibraryView />
    </div>
  )
}

export default App
