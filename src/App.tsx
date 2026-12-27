import { useState } from 'react'
import { Button, Checkbox, IconButton, Panel, SegmentedControl, Slider } from './components/ui'
import { useTheme } from './hooks/useTheme'

type Channel = 'rgb' | 'red' | 'green' | 'blue'

/**
 * Root component. For now it shows a temporary preview of the UI kit;
 * the library and editor views replace it in later steps.
 */
function App() {
  const { theme, toggleTheme } = useTheme()
  const [exposure, setExposure] = useState(0)
  const [temperature, setTemperature] = useState(0)
  const [channel, setChannel] = useState<Channel>('rgb')
  const [favorite, setFavorite] = useState(false)
  const [selected, setSelected] = useState(false)

  return (
    <main style={{ maxWidth: 320, padding: 24, display: 'grid', gap: 16 }}>
      <h1>genzo</h1>

      <div style={{ display: 'flex', gap: 8 }}>
        <Button variant="primary" onClick={toggleTheme}>
          {theme === 'dark' ? 'Light' : 'Dark'} mode
        </Button>
        <Button>Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Delete</Button>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <IconButton label="Favorite" active={favorite} onClick={() => setFavorite(!favorite)}>
          ★
        </IconButton>
        <Checkbox label="Selected" checked={selected} onChange={setSelected} />
      </div>

      <Panel title="Light">
        <Slider
          label="Exposure"
          value={exposure}
          onChange={setExposure}
          min={-5}
          max={5}
          step={0.05}
          formatValue={(v) => v.toFixed(2)}
        />
        <Slider
          label="Temp"
          value={temperature}
          onChange={setTemperature}
          min={-100}
          max={100}
          trackBackground="linear-gradient(to right, #3a7bd5, #e8c547)"
        />
        <SegmentedControl
          label="Curve channel"
          value={channel}
          onChange={setChannel}
          options={[
            { value: 'rgb', label: 'RGB' },
            { value: 'red', label: 'Red' },
            { value: 'green', label: 'Green' },
            { value: 'blue', label: 'Blue' },
          ]}
        />
      </Panel>
    </main>
  )
}

export default App
