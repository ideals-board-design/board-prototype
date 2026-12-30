/* Test versions › Template meeting minutes.
   The Secretary Meeting prototype (src/meeting/MeetingPage) with only the
   Agenda and Minutes tabs active; the other tabs are shown disabled.
   Minutes uses this folder's own copy of the tab (./MinutesTab). */
import { Agentation } from 'agentation'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../../styles/global.css'
import MeetingPage from '../../meeting/MeetingPage'
import { MinutesTab } from './MinutesTab'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MeetingPage enabledTabs={['agenda', 'minutes']} minutesTab={MinutesTab} />
    <Agentation />
  </StrictMode>,
)
