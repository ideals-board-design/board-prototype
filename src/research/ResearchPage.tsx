/* ResearchPage — the hub's "Research" tab: reports with side navigation.
   The EN / UA switch (inside the report) also translates the navigation. */

import { useMemo, useState } from 'react'
import ReportsPage, { type ReportDef } from '../test-versions/board-book-page-nav/ReportsPage'
import CompetitiveSearchAiReport, { ResearchLangContext, type ResearchLang } from './CompetitiveSearchAiReport'

const REPORT_META: Record<ResearchLang, { title: string; subtitle: string }> = {
  en: { title: 'Competitive UX analysis', subtitle: 'Global Search & AI · 4 competitors · EN / UA' },
  uk: { title: 'Конкурентний UX-аналіз', subtitle: 'Глобальний пошук і AI · 4 конкуренти · EN / UA' },
}

export default function ResearchPage() {
  const [lang, setLang] = useState<ResearchLang>('en')
  const ctx = useMemo(() => ({ lang, setLang }), [lang])
  const reports = useMemo<ReportDef[]>(() => [
    { id: 'competitive-search-ai', ...REPORT_META[lang], Comp: CompetitiveSearchAiReport },
  ], [lang])

  return (
    <ResearchLangContext.Provider value={ctx}>
      <ReportsPage reports={reports} navTitle={lang === 'en' ? 'Reports' : 'Звіти'} />
    </ResearchLangContext.Provider>
  )
}
