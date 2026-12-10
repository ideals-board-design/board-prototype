# Competitive UX Analysis: Unified Global Search & AI in Board Portals

- **Product:** iDeals Board
- **Date:** December 4, 2026
- **Research type:** Competitive UX Benchmarking & Product Opportunity Analysis
- **Competitors:** Diligent, Euronext Corporate Solutions, OnBoard, Nasdaq Boardvantage

## Executive Summary

iDeals Board already has two search-related capabilities: **Global Search** (find information across the platform) and **Ask AI** (conversational answers inside one Board Book). They work independently and have different scopes, so users must decide which one to use for their task.

The reviewed competitors take different approaches:

- **Euronext:** AI-enhanced semantic search across board materials.
- **OnBoard:** separate Search and AI Assist, with an accessible conversational interface.
- **Nasdaq Boardvantage:** conversational AI across permitted meetings and materials.
- **Diligent:** contextual AI tools and task-oriented assistance.

The reviewed references do not confirm a competitor that seamlessly combines keyword search and conversational AI in one flow. iDeals can build on what it already has rather than add another AI feature.

**Proposed direction: one entry point, one query, search results and AI answers.**

## Current State: iDeals Board

- **Global Search** is available from the main navigation: search input, recent searches, matching results, keyword highlighting, contextual snippets and navigation to content. It covers the whole platform (indexed entities to be verified) and is built for finding content, not explaining it.
- **Ask AI** is available in the Board Book reader: natural-language questions, generated answers with source references, suggested and follow-up questions, regenerate and copy. It works only within the opened Board Book; nothing shows that it can search across several Board Books or the platform.

## Current UX Problem

Global Search helps users **find** information, Ask AI helps them **understand** it, but the two are separated by entry point and content scope. A board member comparing operating expenses across several meetings can locate materials in Global Search, but Ask AI cannot analyze them together.

> Users must switch between separate search and AI experiences to find and understand information, while the existing Ask AI is limited to a single Board Book.

**Design challenge:** How might we connect Global Search and Ask AI into one experience to find, understand and explore information across the platform, while keeping contextual AI inside individual Board Books?

## Competitive Analysis

- **Diligent.** Contextual AI tools and dedicated workflows (Smart Summary, Smart Prep, Smart Risk Scanner, AI Hub, conversational assistant). Similar to Ask AI in iDeals; no unified global Search + AI was shown. _Takeaway:_ contextual AI is valuable but does not replace cross-platform discovery.
- **Euronext.** Traditional search structure improved with semantic matching, multi-source search, document previews and OCR. Not limited to one document. _Takeaway:_ AI can improve global retrieval without a chatbot.
- **OnBoard.** Separate Search and AI Assist, a compact floating AI input, suggested questions and a conversational panel. A more globally accessible AI entry point than Ask AI in iDeals. _Takeaway:_ AI can be reachable from the wider interface without removing contextual workflows.
- **Nasdaq Boardvantage.** Assistant scoped to "All Permissioned Meetings", with cross-meeting analysis, findings, source references and follow-ups. The most relevant reference for taking Ask AI beyond one Board Book. _Takeaway:_ cross-meeting AI is an established capability in this market.

### Diligent: screenshots

![Conversational assistant with chat history and follow-up actions](diligent-assistant)
![Assistant drafts a resolution next to the chat, with next actions](diligent-document-ai)
![AI Hub: Book summary, SmartPrep Insights, Legal scanner](diligent-ai-hub)

### Euronext: screenshots

![AI Search messaging: one search across every source](euronext-ai-search)
![Folder and date filters with matching documents and folder paths](euronext-filters)

### OnBoard: screenshots

![Assist in the main navigation and the "Ask about meetings & materials" input](onboard-entry)
![Suggested questions after activating the input](onboard-suggestions)
![AI Assist panel opens next to the page](onboard-panel)

### Nasdaq Boardvantage: screenshots

![AI Assistant side panel scoped to All Permissioned Meetings, with suggested questions](nasdaq-assistant)
![Answer with Key Finding, supporting sources and follow-up suggestions](nasdaq-answer)

## Competitive Comparison

| Capability | iDeals | Diligent | Euronext | OnBoard | Nasdaq |
| --- | --- | --- | --- | --- | --- |
| Global Search | Yes | Referenced | Yes | Yes | Search entry visible |
| AI-enhanced semantic search | Not verified | Not verified | Yes | Not verified | Not verified |
| Conversational AI | Yes | Yes | Not verified | Yes | Yes |
| AI within Board Book | Yes | Yes | Not verified | Not verified | Meeting-context AI |
| AI across multiple meetings | Not demonstrated | Not verified | Search across materials | Scope not verified | Yes |
| Source references | Yes | Not verified | Not verified | Not verified | Yes |
| Suggested AI questions | Yes | Yes | Not shown | Yes | Yes |
| Unified Search + AI input | No, flows separate | Not verified | Not verified | Separate entries shown | Not verified |

> Based on the reviewed screenshots and product descriptions. "Not verified" does not mean unavailable.

## Key UX Findings

1. **iDeals already has the core components.** Search entry and results come from Global Search; conversation, generated answers, sources, suggestions and follow-ups come from Ask AI. The task is to connect them, not invent a new model. Shared UI patterns do not guarantee a shared backend.
2. **The main gap is AI scope.** Ask AI covers one Board Book, Nasdaq covers permitted meetings. Questions like "What decisions were made about the budget last year?" or "What risks has the board discussed over the past six months?" need a wider scope.
3. **Separate entry points fragment the experience.** Users must choose between finding and asking, which reflects the system, not their intent. A single entry point removes that choice.
4. **Existing source references are an advantage** and can be extended to cross-meeting answers.
5. **Contextual Ask AI must stay.** Users still need to ask about the document they are reading; the goal is to connect the experiences, not remove one.

## Proposed UX Direction

**Unified Global Search + Ask AI.** The existing Global Search modal stays the entry point, and users type a keyword or a question without choosing a mode.

- **Initial state:** search input, recent searches, suggested AI questions.
- **Keyword query** (`Financial Performance`): traditional results.
- **Natural-language question** (`Why did operating expenses decrease in Q3?`): AI answer, sources, related results and a way to ask follow-ups.
- **Cross-meeting question** (`How have operating expenses changed across the last four board meetings?`): needs AI retrieval beyond a single Board Book.

**Scope stays context-aware.** Global Search and the AI inside it cover all accessible, supported materials. Board Book Ask AI covers the current Board Book. Both can share interaction patterns with different default scopes. Letting users widen the Board Book scope is a possible later step, to be explored separately.

## Concepts and Recommendation

- **Concept A: Automatic intent detection.** One input decides between results and an AI answer. _Pros:_ minimal effort, familiar. _Risks:_ wrong classification, unpredictable results.
- **Concept B: Combined search results + AI.** One input shows an AI answer when appropriate, plus results, sources and follow-ups. _Pros:_ keeps conventional search, answers tied to evidence, no mode choice. _Risks:_ complex hierarchy, higher cognitive load, loading states.
- **Concept C: Search first, AI on demand.** Results first, then "Ask AI about these results". _Pros:_ predictable, low risk. _Risks:_ extra step, AI less discoverable, Search and Ask AI stay distinct.

**Recommended: Concept B**, with these principles:

1. One entry point; no choosing Search or Ask AI first.
2. Search stays fast; AI generation never blocks results.
3. AI answers cite sources.
4. Follow-up questions keep context.
5. Contextual Ask AI stays in the Board Book.
6. AI only retrieves what the user is authorized to access.

## Dependencies and Next Steps

**To validate with engineering:** which entities Global Search indexes; whether Ask AI retrieval can span multiple Board Books; whether Search and Ask AI share indexing and retrieval; whether answers can link to exact passages across documents and meetings; how permissions apply during AI retrieval; whether search results can appear while an answer is generating.

**Next steps:**

1. Audit current Global Search and Ask AI (data sources, permissions, limits).
2. Define the initial Global AI scope: multiple Board Books, all meeting materials, documents outside meetings, other entities.
3. Prototype Concepts A, B and C at low fidelity from the existing modal and Ask AI components.
4. Test with users: find a document, ask about a meeting, compare across meetings, verify an answer, return to results.
5. Align feasibility, scope, permissions and performance with engineering before high-fidelity design.

## Conclusion and Limitations

The opportunity is not to add AI to a search box, but to connect Global Search and a contextual AI assistant into one information discovery system. Euronext shows the value of AI-enhanced retrieval; Nasdaq shows the value of AI that synthesizes across permitted meetings.

**Product vision:** one place to search, one place to ask, direct access to the information behind every answer.

> Limitations: based on the screenshots and references reviewed; competitors' full functionality, architecture and search–AI integration were not independently verified. The unified experience is a design hypothesis needing product, technical and usability validation.
