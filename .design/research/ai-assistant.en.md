# AI assistant for Ideals Board: users, stories and flows

- **Product:** iDeals Board
- **Date:** December 16, 2026
- **Scope:** AI assistant opened from a floating button, plus unified Global Search + Ask AI
- **Based on:** #board-feedback-all (Slack), competitor screenshots, the current Global Search and Board Book Ask AI

## Summary

This report collects what we know so far about an AI assistant for Ideals Board: who it is for, the user stories and flows it must support, and how competitors solve it. The full competitor study is a separate report in the navigation on the left.

**Who it is for.** Both roles, with different main jobs. The **board member** mostly reads, prepares and looks things up, so the assistant is first of all a way to *find and understand* board material. The **secretary** prepares meetings, writes minutes and follows up actions, so the assistant is also a way to *create and keep track*, and the secretary is usually the one who controls AI settings for the workspace.

**Where it lives.** One floating button on every page opens the assistant. Its default scope follows the page the user is on, and it can be widened to all meetings the user may see. It complements, and does not replace, Ask AI inside a Board Book and Global Search.

**What is still open.** Whether the retrieval scope can be widened across several Board Books, how permissions apply to AI answers, and whether the floating button and Global Search share one backend. These need engineering input (see Open questions).

> User stories and flows below are proposals prepared for discussion. They are built from the evidence in section 02 and are not validated with users yet.

## Evidence from the team and customers

Taken from #board-feedback-all. Customer names are left out.

- **Ask AI should go beyond one Board Book.** A customer asked for Ask AI to work on meeting minutes and the transcript too, so users can ask questions about the meeting and produce custom summaries (June 2026).
- **AI summaries need tuning.** The same customer found the AI minutes summary too long and detailed: it reads as a cleaned-up transcript, not a summary of the key points.
- **Planned direction.** Product listed quality improvements to Ask AI and AI minutes, and AI-powered search "some time in the future", with no date (August 2025).
- **Search today.** Global Search covers the material of previous meetings; analytics across meetings is not covered (February 2025). Search and filters for documents were announced for March 2026.
- **Three different "AI" things already exist.** The in-app help bot, the Board Book assistant and AI minutes. Colleagues already ask which one a customer means (September 2026).
- **AI action items** (automatic task creation) are released but barely communicated (December 2026).
- **Data questions come up in sales.** Prospects ask which model is used, how data is handled and retained, where it is processed, and whether AI features can be disabled by default. Current answer: AI data is processed in the same region as hosting, and AI data is deleted with the customer's data on termination.
- **Permissions matter.** Customers ask for restricted agenda items to carry over to minutes, for private-only annotations, and for voting limited to those present. An assistant must never expose what the user cannot open.
- **Interface and scheduling.** One customer called the UI outdated and suggested AI-assisted scheduling and simpler navigation (December 2026).
- **Competitors are moving fast on AI.** Diligent (GovernAI as one entry point, AI Board Member, entities assistant), OnBoard (AI tools, speaker labels in AI minutes), BoardPro (AI assistant, also on mobile), Convene 10 (AI Companion that summarizes, surfaces risks and decisions, retrieves historical records and answers in natural language), BoardPAC (AI minutes).

## Users: Secretary and Board member

- **Board member.** Reads the book before the meeting, needs to know what matters, looks up past decisions, checks tasks assigned to them. Uses the portal periodically, often on a tablet or phone. Sees only what they are permissioned to see.
- **Secretary (corporate secretary, board administrator).** Builds the agenda and board book, runs the meeting, writes and publishes minutes, tracks actions. Sees everything for their boards and usually manages workspace settings, so they decide whether AI is on and for whom.

**Same assistant, different emphasis.**

| | Board member | Secretary |
| --- | --- | --- |
| Main job | Prepare, understand, decide | Prepare, record, follow up |
| Typical question | "What should I focus on in the next meeting?" | "What did we decide on this topic last year?" |
| Content scope | Only what the member may open | All content of their boards |
| Creates content | Rarely (notes, questions) | Often (agenda, minutes, tasks) |
| AI controls | None | Enable, restrict, review data handling |

Open question: do we need a third role, a workspace admin who is not the secretary? In most customers the secretary and the admin are the same person, so this report treats them as one.

## Where AI lives: entry points and scopes

| Entry point | Default scope | Purpose | Status |
| --- | --- | --- | --- |
| Floating AI button (any page) | The current page, widening to all permitted meetings | Ask anything, anywhere | Prototype |
| Global Search | All searchable content | Find, with an AI answer when the query is a question | Concept B |
| Ask AI in the Board Book | The open Board Book | Understand the document being read | Exists |
| AI minutes | One meeting transcript | Draft minutes, ask about the meeting | Exists, Q&A requested |
| Tasks and action items | The user's tasks | Create tasks from answers and minutes | AI action items exist |

Rule: every answer shows its scope ("Context: ...") and lets the user change it.

## User stories

Priority: **Must**, **Should**, **Could**. Each story lists the main acceptance idea and the evidence it comes from.

### Open and ask

- **US-1 · Ask from any page (Must).** As a board member or secretary, I want to open the assistant from a floating button on any page, so that I can ask a question without leaving what I am doing. _Acceptance:_ the panel opens over the page, keeps the page state, closes with a click or Esc. _Evidence:_ floating inputs at OnBoard and BoardPro.
- **US-2 · Start from suggestions (Must).** As a user who does not know what to ask, I want suggested questions tied to my context, so that I learn what the assistant can do. _Acceptance:_ 3 suggestions, refreshable, one click sends. _Evidence:_ OnBoard, Nasdaq, Diligent.
- **US-3 · See and change the scope (Must).** As a user, I want to see what the assistant is looking at and widen or narrow it, so that I trust the answer. _Acceptance:_ a visible context line, with options "this page", "this meeting", "this board book", "all my meetings". _Evidence:_ Nasdaq "All Permissioned Meetings"; our gap between Board Book and platform scope.

### Find and understand

- **US-4 · One search box (Must).** As a user, I want to type a keyword or a question in Global Search without choosing a mode, so that I do not decide between Search and AI first. _Acceptance:_ keyword shows results; a question shows an AI answer plus results; results never wait for the answer. _Evidence:_ concept analysis; no competitor shown with this.
- **US-5 · Answers with sources (Must).** As a user, I want every answer to cite the documents it used and open them, so that I can verify it. _Acceptance:_ source chips open the file at the passage; the user can return to the chat. _Evidence:_ Nasdaq, our Ask AI.
- **US-6 · Follow-up questions (Should).** As a user, I want to keep asking without restating the topic, so that I can dig deeper. _Acceptance:_ the context is kept until the user clears it or changes scope; the active sources are shown.
- **US-7 · Cross-meeting questions (Must).** As a board member, I want to ask about decisions, risks and figures across meetings, so that I see how a topic evolved. _Acceptance:_ an answer built from several meetings, each source labeled with meeting and date. _Evidence:_ Nasdaq; Convene AI Companion; current gap.
- **US-8 · Stay in the Board Book (Must).** As a reader, I want Ask AI inside the Board Book to keep working as it does, so that I can ask about the page in front of me. _Acceptance:_ no regression; a link to widen the scope.

### Prepare and record

- **US-9 · Meeting prep digest (Should).** As a board member, I want a short answer to "what should I pay attention to in the next meeting?", so that I use my prep time well. _Evidence:_ Nasdaq suggested question; OnBoard "summarize the Board Book for my next meeting".
- **US-10 · Draft from history (Could).** As a secretary, I want help drafting an agenda item from earlier meetings, so that I do not start from a blank page. _Evidence:_ customer ideas around scheduling and agenda building.
- **US-11 · Ask about the minutes and transcript (Should).** As a secretary, I want to ask questions about a meeting and generate custom summaries from the transcript, so that I can finish minutes faster. _Evidence:_ customer request; complaint that the summary is too long.
- **US-12 · Actions from answers (Should).** As a secretary, I want to turn what the assistant finds into tasks after I confirm them, so that follow-up is not lost. _Acceptance:_ the assistant proposes, the user edits and confirms; nothing is created silently. _Evidence:_ AI action items already exist.

### Trust, permissions and control

- **US-13 · Only what I may see (Must).** As any user, I want answers, previews and sources limited to what I can open, so that confidential material stays protected. _Acceptance:_ restricted agenda items, restricted minutes and others' private notes never appear. _Evidence:_ customer requests on restricted items and private annotations.
- **US-14 · Feedback and honesty (Should).** As a user, I want to copy, rate and regenerate an answer and see that it may be inaccurate, so that I use it with care. _Acceptance:_ copy, thumbs up/down, regenerate; a short disclaimer. _Evidence:_ our Ask AI reference.
- **US-15 · Control AI for the workspace (Must).** As a secretary or admin, I want to turn the assistant on or off and see how data is handled, so that I can meet our policy. _Acceptance:_ a workspace switch; a link to data handling (region, retention, no external model sharing). _Evidence:_ prospect questions on AI defaults, model and retention.
- **US-16 · Clear and private history (Could).** As a user, I want to clear my conversation, so that nothing lingers on a shared device.

### On any device

- **US-17 · Works on tablet and phone (Should).** As a board member on the move, I want the assistant as a full-screen sheet on small screens, so that I can use it one-handed. _Evidence:_ BoardPro AI assistant in its mobile app; board members often read on tablets.

## User flows

Each flow lists the entry, the main steps and the ways it can go wrong. "System" means the assistant.

### F1 · Ask from any page

**Roles:** board member, secretary. **Entry:** the floating button.

1. The user opens the button. The panel opens with the page context and suggestions.
2. The user types a question or picks a suggestion.
3. System shows a loading state, then the answer with sources.
4. The user reads, copies, rates, or asks a follow-up.
5. The user closes the panel; the conversation is kept until cleared.

**Alternatives:** no answer found (see F12); the user changes the scope before asking (F3).

### F2 · Start from a suggested question

1. The user opens the panel and sees suggestions linked to the page, for example on Tasks: "Which tasks are overdue?".
2. The user clicks one; it is sent as their message.
3. System answers; new suggestions follow the answer.
4. "Refresh" replaces the suggestions.

### F3 · Change the scope

1. The user clicks the context line.
2. System lists the available scopes: this page, this meeting, this board book, all my meetings.
3. The user picks one; the context line updates and a note appears in the chat.
4. Later answers use the new scope; earlier answers keep theirs.

**Edge case:** a scope the user cannot access is not offered.

### F4 · Search by keyword (Global Search)

1. The user opens Global Search and types `Financial Performance`.
2. System shows ordinary results with highlighted matches and snippets.
3. No AI answer blocks the list. An "Ask AI about these results" action stays available.

### F5 · Ask a question in Global Search

1. The user types a question, for example "Why did operating expenses decrease in Q3?".
2. System shows results at once and an AI answer card above them once ready.
3. The card shows the answer, sources and a button to continue in the assistant.
4. The user opens a source or a result, or continues the conversation.

### F6 · Follow up

1. The user asks a related question: "Compare this with last year".
2. System keeps the topic and the sources, and says which sources it uses now.
3. If the user changes the topic or scope, the system says it is starting fresh.

### F7 · Open a source and come back

1. The user clicks a source chip.
2. System opens the document at the passage, in a side view or new tab.
3. The user returns; the conversation is where they left it.

**Edge case:** the source was deleted or access changed; the chip shows "No longer available".

### F8 · Cross-meeting question

1. The user asks: "How have operating expenses changed across the last four board meetings?".
2. System collects material from the meetings the user may see, and answers with a short comparison.
3. Sources are grouped by meeting and date.
4. If some meetings are not accessible, the answer says it covers only the ones available.

### F9 · Board Book Ask AI and widening the scope

1. A reader opens a Board Book and uses Ask AI as today.
2. The reader sees "Ask across all meetings" and clicks it.
3. System moves the question to the global assistant with the Board Book as the starting context.

### F10 · Prepare for the next meeting (board member)

1. The member opens the assistant on the meeting page and picks "What should I pay attention to?".
2. System summarizes the agenda, new documents, open actions assigned to them, and past decisions that relate to the topics.
3. The member opens any item from the answer.

### F11 · Minutes and actions (secretary)

1. The secretary opens a meeting with minutes and asks "List decisions and action owners".
2. System answers from the transcript and minutes.
3. System offers "Create tasks"; the secretary reviews, edits owners and dates, and confirms.
4. Tasks appear in Tasks; the chat links to them.

**Edge case:** an owner is not a member of the board; the system asks the secretary to choose one.

### F12 · No answer, error or slow answer

- **No answer found:** the system says so, shows search results for the same words, and suggests narrowing or widening the scope.
- **Outside the scope:** the system says the question is outside the chosen scope and offers to widen it.
- **Slow answer:** results show first; the answer card shows progress and can be cancelled.
- **Error:** a short message, a retry button, the question is kept.

### F13 · Permissions and restricted content

1. The question touches a restricted agenda item or restricted minutes.
2. System answers only from content the user may open and does not hint at hidden content.
3. If the user opens a source they lose access to, the system shows a clear "no access" message.

### F14 · Workspace control (secretary or admin)

1. The secretary opens Settings and finds the AI section.
2. The secretary turns the assistant on or off for the workspace, and reads the data handling summary.
3. When AI is off, the floating button is hidden and Global Search works as today.

### F15 · Phone and tablet

1. The user taps the floating button.
2. The assistant opens as a full-screen sheet with the same header, context, chat and input.
3. A swipe or the close button returns to the page.

## Edge cases and states

- **First use:** short intro, suggestions, data handling link.
- **Empty context:** the page has no content; suggestions switch to general ones.
- **Long conversation:** older messages collapse; a "Clear conversation" action.
- **Language:** the answer follows the user's language where supported; AI minutes language is a known request.
- **Offline:** the button explains that AI needs a connection; offline reading still works.
- **Inaccurate answer:** thumbs down opens a short reason list; the text stays visible.
- **Accessibility:** keyboard open and close, focus moves to the input, answers are announced; this is also a gap in the product today (WCAG audit, September 2026).

## Open questions

- Can retrieval span several Board Books and all meetings, and how fast?
- Do Global Search and the assistant share indexing and a permission model?
- Which sources can be linked to an exact passage?
- Is the floating button on every page, or only on content pages (meetings, documents, tasks)?
- Does the secretary need an approval step before AI-created tasks or drafts?
- Which of the three existing "AI" experiences should the user see as one assistant, and what do we call it?
- What are the default AI settings for new workspaces, and who can change them?
- Do we need audit entries for AI queries?
