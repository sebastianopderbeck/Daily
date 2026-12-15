import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/dm-sans/latin-600.css'
import './styles/tokens.css'
import './styles/global.css'
import './styles/motion.css'
import App from './App'
import { startEntrance } from './motion/entrance'

const container = document.getElementById('root')

if (container) {
  startEntrance()
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
