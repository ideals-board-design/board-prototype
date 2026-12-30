/* AiAssistantReport — "AI assistant: users, user stories and flows".
   Language comes from ResearchLangContext (shared with the competitive report).
   Sources: `.design/research/ai-assistant.{en,uk}.md`. */

import { useContext } from 'react'
import ReportPage from '../test-versions/board-book-page-nav/ReportPage'
import { SegmentControl } from '../components/SegmentControl/SegmentControl'
import { ResearchLangContext, type ResearchLang } from './CompetitiveSearchAiReport'
import enMd from '../../.design/research/ai-assistant.en.md?raw'
import ukMd from '../../.design/research/ai-assistant.uk.md?raw'
import styles from './CompetitiveSearchAiReport.module.css'

const LANGS = [
  { id: 'en', label: 'EN' },
  { id: 'uk', label: 'UA' },
]

export default function AiAssistantReport() {
  const { lang, setLang } = useContext(ResearchLangContext)

  return (
    <div className={styles.root}>
      <div className={styles.langBar}>
        <SegmentControl
          size="s"
          items={LANGS}
          value={lang}
          onChange={id => setLang(id as ResearchLang)}
        />
      </div>
      <ReportPage
        rich
        eyebrow={lang === 'en' ? 'AI assistant · Users, stories, flows' : 'AI-асистент · Користувачі, stories, флоу'}
        md={lang === 'en' ? enMd : ukMd}
        shots={[]}
        images={{}}
      />
    </div>
  )
}
