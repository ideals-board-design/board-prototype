/* ActionLogTestPage — Test versions › Action log.

   The Meeting prototype page (same shell, header and tabs) locked to the
   Action log tab: the other tabs show hover but do nothing on click, so
   testers stay focused on the Action log. */

import MeetingPage from '../../meeting/MeetingPage'

export default function ActionLogTestPage() {
  return <MeetingPage lockedTab="tasks" />
}
