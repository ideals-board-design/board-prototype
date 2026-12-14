import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Agentation } from 'agentation'
import '../styles/global.css'
import RecycleBinPage from './RecycleBinPage'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RecycleBinPage />
    {import.meta.env.DEV && <Agentation />}
  </StrictMode>,
)
