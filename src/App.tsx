import { useTheme } from './hooks/useTheme'

/** Root component. Library and editor views get mounted here in later steps. */
function App() {
  const { theme, toggleTheme } = useTheme()

  return (
    <main>
      <h1>genzo</h1>
      {/* Temporary plain button: replaced by the shared Button component in step 2. */}
      <button type="button" onClick={toggleTheme}>
        Switch to {theme === 'dark' ? 'light' : 'dark'} mode
      </button>
    </main>
  )
}

export default App
