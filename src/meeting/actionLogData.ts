/* Action log — seed data and pure helpers (filtering, export).
   Figma: Meetings › Action log (33037:404462). */

export type ActionStatus = 'Draft' | 'In progress' | 'Overdue' | 'Completed'

export const STATUSES: ActionStatus[] = ['Draft', 'In progress', 'Overdue', 'Completed']

export const STATUS_COLOR: Record<ActionStatus, string> = {
  Draft:            'var(--yellow-50)',
  'In progress':    'var(--blue-50)',
  Overdue:          'var(--red-50)',
  Completed:        'var(--green-50)',
}

export interface ActionUser { id: string; name: string; photo?: boolean }

/** Everyone who can be assigned an action (drives the assignee filter and drawer). */
export const USERS: ActionUser[] = [
  { id: 'alexander', name: 'Alexander Anderson' },
  { id: 'anna',      name: 'Anna Sims',          photo: true },
  { id: 'bella-m',   name: 'Bella Martinez',     photo: true },
  { id: 'bella-s',   name: 'Bella Simon' },
  { id: 'christopher', name: 'Christopher Lee' },
  { id: 'joshua',    name: 'Joshua Taylor' },
  { id: 'liam',      name: 'Liam Carter',        photo: true },
  { id: 'logan',     name: 'Logan White',        photo: true },
  { id: 'michael',   name: 'Michael Donaldson' },
  { id: 'olivia',    name: 'Olivia Thompson',    photo: true },
  { id: 'sophia',    name: 'Sophia Anson',       photo: true },
]

export const userById = (id: string): ActionUser =>
  USERS.find(u => u.id === id) ?? { id, name: id }

export interface ActionAttachment { id: string; name: string }

export interface ActionItem {
  id:          string
  title:       string
  status:      ActionStatus
  /** First entry is the lead assignee shown in the table; the rest collapse into "+N". */
  assignees:   string[]
  /** Assignee ids who have marked their part done. */
  doneBy:      string[]
  due:         string          // ISO date
  /** Assignee id of whoever raised the action. */
  createdBy:   string
  createdOn:   string          // ISO date
  completedOn: string | null   // ISO date, only for Completed actions
  linkedTo:    string[]
  description: string
  attachments: ActionAttachment[]
}

export interface ActionGroup { id: string; name: string; actions: ActionItem[] }

/** Deterministic sample "created by" so rows differ. */
function seedOf(id: string): number {
  return [...id].reduce((t, c) => t + c.charCodeAt(0), 0)
}

const MONTHS: Record<string, string> = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
}

/* Every date of an action falls in its meeting's month (`feb-2027` → February 2027):
   created early in the month; Overdue due a few days later (before "today",
   Feb 11 for the current meeting); Completed done 1–3 days after it was created,
   due after that; Draft / In progress due late in the month. */
function datesInMonth(groupId: string, a: ActionItem): Pick<ActionItem, 'createdOn' | 'due' | 'completedOn'> {
  const [mon, year] = groupId.split('-')
  const ym = `${year}-${MONTHS[mon]}`
  const day = (d: number) => `${ym}-${String(d).padStart(2, '0')}`
  const n = seedOf(a.id)
  const created = 1 + n % 5                       // 1–5
  switch (a.status) {
    case 'Overdue':
      return { createdOn: day(created), due: day(created + 3 + n % 3), completedOn: null }      // ≤ 10
    case 'Completed': {
      const done = created + 1 + n % 3                                                         // ≤ 8
      return { createdOn: day(created), due: day(done + 2 + n % 4), completedOn: day(done) }  // ≤ 13
    }
    default:
      return { createdOn: day(created), due: day(18 + n % 10), completedOn: null }            // 18–27
  }
}

function item(
  id: string, title: string, status: ActionStatus, assignees: string[],
  extra: Partial<ActionItem> = {},
): ActionItem {
  return {
    id, title, status, assignees,
    doneBy: status === 'Completed' ? [...assignees] : [],
    // Dates are set by group() from the meeting's month.
    due: '', createdOn: '', completedOn: null,
    createdBy: USERS[(seedOf(id) * 3) % USERS.length].id,
    linkedTo: [],
    description: '',
    attachments: [],
    ...extra,
  }
}

/** Builds a meeting group, dates its actions within the meeting's month and links them back to it. */
function group(id: string, name: string, actions: ActionItem[]): ActionGroup {
  return {
    id, name,
    actions: actions.map(a => ({
      ...a,
      ...datesInMonth(id, a),
      linkedTo: a.linkedTo.length ? a.linkedTo : [name, '2. Results of 2026 Q3'],
    })),
  }
}

export const SEED_GROUPS: ActionGroup[] = [
  group('feb-2027', 'Board of Directors / February 2027', [
    item('a1', 'Board - Reinstatement of AFRACMA membership 11/01/27', 'Overdue', ['michael']),
    item('a2', 'Board - Admission to membership 11/01/27', 'Draft', ['logan']),
    item('a8', 'Approve the revised board charter', 'In progress', ['bella-m']),
    item('a9', 'Circulate the Q4 financial pack to directors', 'Completed', ['bella-s']),
  ]),
  group('jan-2027', 'Board of Directors / January 2027', [
    item('a3', 'Board - Endorsement of Joint Statement Supporting the National Anti-Racism Framework', 'Overdue', ['michael']),
    item('a4', 'Board - Admission to membership 23/12/26', 'Draft', ['logan']),
    item('a5', 'Board - Appointments 14/12/26', 'Completed', ['olivia']),
    item('a6', 'Distribute new policy across departments and based on this prepare a report.', 'In progress',
      ['liam', 'alexander', 'sophia', 'olivia'],
      {
        attachments: [
          { id: 'f1', name: 'STAR Enterprises report - December 28 2026.doc' },
          { id: 'f2', name: 'Financial results 2026.xls' },
        ],
      }),
    item('a7', 'Board - Admission to membership 08/12/26', 'Completed', ['bella-s']),
  ]),
  group('dec-2026', 'Board of Directors / December 2026', [
    item('b1', 'Board - Approval to sign Deed of Variation from the Commonwealth', 'In progress', ['liam', 'christopher', 'joshua', 'anna']),
    item('b2', 'Review the draft annual report before circulation', 'In progress', ['olivia']),
    item('b3', 'Confirm venue for the February offsite', 'Completed', ['alexander']),
    item('b4', 'Approve the 2027 operating budget', 'In progress', ['michael']),
    item('b5', 'Appoint the external auditor for FY2027', 'Completed', ['sophia']),
    item('b6', 'Update the board calendar for 2027', 'Draft', ['joshua']),
    item('b7', 'Review the cyber security incident report', 'Overdue', ['logan']),
  ]),
  group('nov-2026', 'Board of Directors / November 2026', [
    item('c1', 'Update the delegations of authority policy', 'In progress', ['liam']),
    item('c2', 'Update the conflicts of interest register', 'Draft', ['christopher']),
    item('c3', 'Circulate revised terms of reference', 'Completed', ['joshua']),
    item('c4', 'Prepare the risk appetite statement', 'In progress', ['bella-m']),
    item('c5', 'Collect director skills matrix responses', 'Overdue', ['anna']),
    item('c6', 'Schedule the committee chair handover', 'Draft', ['sophia']),
    item('c7', 'Approve the revised remuneration framework', 'Completed', ['olivia']),
    item('c8', 'Circulate the Q3 financial pack to directors', 'Completed', ['bella-s']),
    item('c9', 'Confirm membership fees for 2027', 'Overdue', ['alexander']),
  ]),
  group('oct-2026', 'Board of Directors / October 2026', [
    item('d1', 'Brief department heads on the revised procurement policy', 'In progress', ['liam', 'olivia', 'bella-m', 'logan']),
    item('d2', 'Sign off the internal audit plan', 'Completed', ['michael']),
    item('d3', 'Share the sustainability disclosure draft', 'Draft', ['alexander']),
    item('d4', 'Renew director and officer insurance', 'Overdue', ['bella-s']),
    item('d5', 'Collect apologies for the October meeting', 'Completed', ['logan']),
    item('d6', 'Publish the updated delegations register', 'In progress', ['christopher']),
  ]),
]

/* ── Filtering ─────────────────────────────────────────────── */

export interface ActionFilters { statuses: string[]; assignees: string[] }

export const NO_FILTERS: ActionFilters = { statuses: [], assignees: [] }

export const hasFilters = (f: ActionFilters) => f.statuses.length > 0 || f.assignees.length > 0

export function matchesFilters(a: ActionItem, f: ActionFilters): boolean {
  if (f.statuses.length && !f.statuses.includes(a.status)) return false
  if (f.assignees.length && !a.assignees.some(id => f.assignees.includes(id))) return false
  return true
}

/** Groups with only their matching actions; groups left empty are dropped. */
export function filterGroups(groups: ActionGroup[], f: ActionFilters): ActionGroup[] {
  return groups
    .map(g => ({ ...g, actions: g.actions.filter(a => matchesFilters(a, f)) }))
    .filter(g => g.actions.length > 0)
}

/* ── Display helpers ───────────────────────────────────────── */

export function formatDue(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

/* ── Export ────────────────────────────────────────────────── */

const csvCell = (v: string) => `"${v.replace(/"/g, '""')}"`

export function toCsv(groups: ActionGroup[]): string {
  const rows = [['Meeting', 'Action', 'Status', 'Assignees', 'Due date']]
  for (const g of groups) {
    for (const a of g.actions) {
      rows.push([g.name, a.title, a.status, a.assignees.map(id => userById(id).name).join('; '), formatDue(a.due)])
    }
  }
  return rows.map(r => r.map(csvCell).join(',')).join('\n')
}
