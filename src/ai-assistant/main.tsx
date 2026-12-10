/* AI assistant prototype — the Tasks page with a floating AI agent button. */

import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Agentation } from 'agentation'
import '../styles/global.css'
import App from '../app/App'
import { AiAgentFab } from './AiAgentFab'
import { AiAgentPanel } from './AiAgentPanel'

function Prototype() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <App initialPage="tasks" />
      <AiAgentPanel open={open} onClose={() => setOpen(false)} />
      <AiAgentFab open={open} onClick={() => setOpen(o => !o)} />
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Prototype />
    {import.meta.env.DEV && <Agentation />}
  </StrictMode>,
)
