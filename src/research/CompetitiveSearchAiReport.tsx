/* CompetitiveSearchAiReport — "Competitive UX Analysis: Global Search & AI".

   One report, two languages (EN / UA). The language lives in ResearchPage (via
   ResearchLangContext) so the side navigation follows the body language.
   Sources: `.design/research/competitive-search-ai.{en,uk}.md`. */

import { createContext, useContext } from 'react'
import ReportPage from '../test-versions/board-book-page-nav/ReportPage'
import { SegmentControl } from '../components/SegmentControl/SegmentControl'
import enMd from '../../.design/research/competitive-search-ai.en.md?raw'
import ukMd from '../../.design/research/competitive-search-ai.uk.md?raw'
import diligent_assistant from '../../.design/research/screenshots/diligent-assistant.png'
import diligent_document_ai from '../../.design/research/screenshots/diligent-document-ai.png'
import diligent_ai_hub from '../../.design/research/screenshots/diligent-ai-hub.png'
import euronext_ai_search from '../../.design/research/screenshots/euronext-ai-search.png'
import euronext_filters from '../../.design/research/screenshots/euronext-filters.png'
import onboard_entry from '../../.design/research/screenshots/onboard-entry.png'
import onboard_suggestions from '../../.design/research/screenshots/onboard-suggestions.png'
import onboard_panel from '../../.design/research/screenshots/onboard-panel.png'
import nasdaq_assistant from '../../.design/research/screenshots/nasdaq-assistant.png'
import nasdaq_answer from '../../.design/research/screenshots/nasdaq-answer.png'
import styles from './CompetitiveSearchAiReport.module.css'

const IMAGES: Record<string, string> = {
  'diligent-assistant': diligent_assistant,
  'diligent-document-ai': diligent_document_ai,
  'diligent-ai-hub': diligent_ai_hub,
  'euronext-ai-search': euronext_ai_search,
  'euronext-filters': euronext_filters,
  'onboard-entry': onboard_entry,
  'onboard-suggestions': onboard_suggestions,
  'onboard-panel': onboard_panel,
  'nasdaq-assistant': nasdaq_assistant,
  'nasdaq-answer': nasdaq_answer,
}

export type ResearchLang = 'en' | 'uk'

export const ResearchLangContext = createContext<{ lang: ResearchLang; setLang: (l: ResearchLang) => void }>({
  lang: 'en',
  setLang: () => {},
})

const LANGS = [
  { id: 'en', label: 'EN' },
  { id: 'uk', label: 'UA' },
]

export default function CompetitiveSearchAiReport() {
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
        eyebrow={lang === 'en' ? 'Competitive UX analysis · Board portal' : 'Конкурентний UX-аналіз · Board-портал'}
        md={lang === 'en' ? enMd : ukMd}
        shots={[]}
        images={IMAGES}
      />
    </div>
  )
}
