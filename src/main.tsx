import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// The old demo kept Twilio credentials in this key. Remove them from this browser.
localStorage.removeItem('reviewjet-storage')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
