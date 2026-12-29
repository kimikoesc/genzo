import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/archivo/wdth.css' // weight and width axes
import './styles/theme.css'
import './styles/global.scss'
import App from './App.tsx'
import { PhotoProvider } from './state/PhotoProvider'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PhotoProvider>
      <App />
    </PhotoProvider>
  </StrictMode>,
)
