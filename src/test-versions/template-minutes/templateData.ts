/* Minutes templates — data model for the manual template flow
   (Apply template → Create template → Template builder → Apply).

   A template is an ordered list of lines. Lines hold static text and
   dynamic fields; the single `agenda` line is the repeating Agenda items
   block, configured by `Template.agenda`. Rendering a template against a
   meeting (`MeetingData`) produces the minutes document. */

export type FieldKey =
  | 'meetingName' | 'group' | 'date' | 'time' | 'timeZone' | 'place' | 'meetingType' | 'signature'
  | 'present' | 'inAttendance' | 'apologies' | 'chair' | 'secretary'

export type FieldGroup = 'Meeting details' | 'Participants'

export interface FieldDef {
  key:   FieldKey
  label: string
  group: FieldGroup
}

export const FIELDS: FieldDef[] = [
  { key: 'meetingName',  label: 'Meeting name',  group: 'Meeting details' },
  { key: 'group',        label: 'Group',         group: 'Meeting details' },
  { key: 'date',         label: 'Date',          group: 'Meeting details' },
  { key: 'time',         label: 'Time',          group: 'Meeting details' },
  { key: 'timeZone',     label: 'Time zone',     group: 'Meeting details' },
  { key: 'place',        label: 'Place',         group: 'Meeting details' },
  { key: 'present',      label: 'Present',       group: 'Participants' },
  { key: 'inAttendance', label: 'In attendance', group: 'Participants' },
  { key: 'apologies',    label: 'Apologies',     group: 'Participants' },
  { key: 'chair',        label: 'Chair',         group: 'Participants' },
  { key: 'secretary',    label: 'Secretary',     group: 'Participants' },
]

/* meetingType / signature stay in the data but are not offered in the editor panel */
const EXTRA_LABELS: Partial<Record<FieldKey, string>> = { meetingType: 'Meeting type', signature: 'Signature' }
/* one-line description shown in the field settings popover */
export const FIELD_DESC: Partial<Record<FieldKey, string>> = {
  meetingName: 'Name of the meeting', group: 'Group or committee', date: 'Meeting date', time: 'Start and end time',
  timeZone: 'Time zone of the meeting', place: 'Meeting location', present: 'Members present',
  inAttendance: 'Guests in attendance', apologies: 'Members who sent apologies', chair: 'Chair of the meeting', secretary: 'Secretary of the meeting',
}
export const fieldLabel = (key: FieldKey) => FIELDS.find(f => f.key === key)?.label ?? EXTRA_LABELS[key] ?? key

export type AgendaLayout = 'table' | 'paragraphs' | 'outline'
export type AgendaPart = 'discussion' | 'resolution' | 'votes' | 'duration' | 'presenter' | 'actions'

export const AGENDA_PARTS: { key: AgendaPart; label: string }[] = [
  { key: 'discussion', label: 'Discussion' },
  { key: 'resolution', label: 'Resolution' },
  { key: 'votes',      label: 'Voting results' },
  { key: 'duration',   label: 'Duration' },
  { key: 'presenter',  label: 'Presenter' },
  { key: 'actions',    label: 'Action items' },
]

export const AGENDA_LAYOUTS: { key: AgendaLayout; label: string }[] = [
  { key: 'table',      label: 'Table per item' },
  { key: 'paragraphs', label: 'Paragraphs' },
  { key: 'outline',    label: 'Outline' },
]

/* What a field prints when the meeting has no value for it. */
export type EmptyMode = 'hide' | 'dash' | 'text'
export const EMPTY_TEXT = 'To be confirmed'
export const EMPTY_OPTIONS: { key: EmptyMode; label: string }[] = [
  { key: 'hide', label: 'Hide it' },
  { key: 'dash', label: 'Show a dash “—”' },
  { key: 'text', label: `Show text: “${EMPTY_TEXT}”` },
]

export interface LinePart { label: string; field: FieldKey; empty?: EmptyMode }

export type TemplateLine =
  | { id: string; kind: 'heading'; text: string; field?: FieldKey }
  | { id: string; kind: 'fields';  parts: LinePart[] }
  | { id: string; kind: 'section'; text: string }
  | { id: string; kind: 'text';    text: string }
  | { id: string; kind: 'agenda' }
  | { id: string; kind: 'attendance'; layout?: AttendanceLayout; rows?: FieldKey[] }   // Present / In attendance / Apologies …
  | { id: string; kind: 'signature'; layout?: SignatureLayout; lines?: SignatureEntry[] }   // signature lines at the end
  | { id: string; kind: 'actions'; layout?: ActionsLayout; columns?: ActionColumn[] }   // all action items of the meeting

/* Attendance table block: which people fields it lists, as a table or as lines */
export type AttendanceLayout = 'table' | 'lines'
export const ATTENDANCE_OPTIONS: FieldKey[] = ['present', 'inAttendance', 'apologies', 'chair', 'secretary']
export const ATTENDANCE_DEFAULT: FieldKey[] = ['present', 'inAttendance', 'apologies']

/* Action items table block: columns to show, as a table or as a list */
export type ActionsLayout = 'table' | 'list'
export type ActionColumn = 'action' | 'owner' | 'due' | 'item'
export const ACTION_COLUMNS: { key: ActionColumn; label: string }[] = [
  { key: 'action', label: 'Action' },
  { key: 'owner',  label: 'Owner' },
  { key: 'due',    label: 'Due date' },
  { key: 'item',   label: 'Agenda item' },
]
export const ACTION_DEFAULT: ActionColumn[] = ['action', 'owner', 'due']

/* Signature lines block. Who signs is free text — a role ("Chair") or a
   name ("Viktoria Kovalenko"); a date line prints "Date: ………". */
export type SignatureLayout = 'row' | 'stacked'
export interface SignatureEntry { id: string; kind: 'sign' | 'date'; label: string }
export const SIGNATURE_DEFAULT: SignatureEntry[] = [
  { id: 'sign-chair',     kind: 'sign', label: 'Chair' },
  { id: 'sign-secretary', kind: 'sign', label: 'Secretary' },
]

export interface AgendaConfig { layout: AgendaLayout; parts: AgendaPart[] }

export interface MinutesTemplate {
  id:          string
  name:        string
  description: string
  group:       'default' | 'mine'
  lines:       TemplateLine[]
  agenda:      AgendaConfig
}

let seq = 0
export const uid = (prefix = 'l') => `${prefix}-${Date.now().toString(36)}-${(seq++).toString(36)}`

/* Starter structure used by "Blank template" and the defaults below. */
export function starterLines(): TemplateLine[] {
  return [
    { id: uid(), kind: 'heading', text: 'Meeting minutes:', field: 'meetingName' },
    { id: uid(), kind: 'fields', parts: [
      { label: 'Date:', field: 'date' }, { label: 'Time:', field: 'time' }, { label: 'Place:', field: 'place' },
    ] },
    { id: uid(), kind: 'section', text: 'Attendees' },
    { id: uid(), kind: 'fields', parts: [{ label: 'Present:', field: 'present' }] },
    { id: uid(), kind: 'fields', parts: [{ label: 'In attendance:', field: 'inAttendance' }] },
    { id: uid(), kind: 'fields', parts: [{ label: 'Apologies:', field: 'apologies' }] },
    { id: uid(), kind: 'agenda' },
  ]
}

const FULL: AgendaConfig = { layout: 'table', parts: ['discussion', 'resolution', 'votes'] }

export const DEFAULT_TEMPLATES: MinutesTemplate[] = [
  {
    id: 'formal', name: 'Formal board meeting', group: 'default',
    description: 'A structured template for formal board meetings.',
    lines: [
      { id: 'f1', kind: 'heading', text: 'Board meeting minutes' },
      { id: 'f2', kind: 'fields', parts: [{ label: 'Date:', field: 'date' }, { label: 'Time:', field: 'time' }] },
      { id: 'f3', kind: 'fields', parts: [{ label: 'Place:', field: 'place' }] },
      { id: 'f4', kind: 'section', text: 'Attendees' },
      { id: 'f5', kind: 'fields', parts: [{ label: 'Present:', field: 'present' }] },
      { id: 'f6', kind: 'agenda' },
    ],
    agenda: FULL,
  },
  {
    id: 'committee', name: 'Committee / informal', group: 'default',
    description: 'A lighter layout for committee and working-group meetings.',
    lines: [
      { id: 'c1', kind: 'heading', text: 'Notes:', field: 'meetingName' },
      { id: 'c2', kind: 'fields', parts: [{ label: 'Date:', field: 'date' }, { label: 'Place:', field: 'place' }] },
      { id: 'c3', kind: 'fields', parts: [{ label: 'Present:', field: 'present' }] },
      { id: 'c4', kind: 'agenda' },
    ],
    agenda: { layout: 'paragraphs', parts: ['discussion', 'actions'] },
  },
  {
    id: 'classic', name: 'Classic outline', group: 'default',
    description: 'Numbered outline with short summaries under each agenda item.',
    lines: [
      { id: 'o1', kind: 'heading', text: '', field: 'meetingName' },
      { id: 'o2', kind: 'fields', parts: [{ label: 'Date:', field: 'date' }, { label: 'Time:', field: 'time' }, { label: 'Time zone:', field: 'timeZone' }] },
      { id: 'o3', kind: 'agenda' },
    ],
    agenda: { layout: 'outline', parts: ['discussion', 'resolution'] },
  },
  {
    id: 'monthly', name: 'Monthly board meeting', group: 'mine',
    description: 'Saved from Board of Directors / February 2026.',
    lines: starterLines(),
    agenda: FULL,
  },
  {
    id: 'committee-mine', name: 'Committee meeting', group: 'mine',
    description: 'Your committee layout with presenters and durations.',
    lines: starterLines(),
    agenda: { layout: 'table', parts: ['discussion', 'resolution', 'votes', 'duration', 'presenter'] },
  },
]

/* --------------------------------------------------------------- meetings */

export interface AgendaItemData {
  title:      string
  discussion: string
  resolution: string
  votes:      { for: number; against: number; abstained: number } | null
  duration:   string
  presenter:  string
  actions:    string
}

export interface MeetingData {
  id:     string
  label:  string
  fields: Record<FieldKey, string>
  agenda: AgendaItemData[]
}

export const THIS_MEETING: MeetingData = {
  id: 'this',
  label: 'This meeting',
  fields: {
    meetingName:  'Board of Directors / March 2026',
    group:        'Board of Directors',
    date:         '27 March 2026',
    time:         '11:00 – 15:00',
    timeZone:     '(UTC-5) New York',
    place:        '1535 Broadway, New York, NY 10036',
    present:      'Brian Rubinstein, Colin Darrans, Emily Jones, Cheryl Jameson, Thomas Sonnenshein',
    inAttendance: 'Michael Donaldson, Sam Wood',
    apologies:    '',
    meetingType:  'Regular board meeting',
    signature:    'Cheryl Jameson, Chairman',
    chair:        'Cheryl Jameson',
    secretary:    'Michael Donaldson',
  },
  agenda: [
    { title: 'Call to order', discussion: 'Cheryl Jameson, Chairman, called the meeting to order at 11:00 a.m. and confirmed that a quorum was present.', resolution: '—', votes: null, duration: '5 min', presenter: 'Cheryl Jameson', actions: '—' },
    { title: 'Approval of previous meeting minutes', discussion: 'The Board reviewed the minutes of the February 2026 meeting.', resolution: 'The minutes of the previous meeting were approved as presented.', votes: { for: 7, against: 0, abstained: 0 }, duration: '5 min', presenter: 'Michael Donaldson', actions: '—' },
    { title: 'Financial report', discussion: 'Thomas Sonnenshein presented Q4 results and the 2026 budget outlook.', resolution: 'The Board approved the 2026 operating budget.', votes: { for: 6, against: 0, abstained: 1 }, duration: '10 min', presenter: 'Thomas Sonnenshein', actions: 'Circulate the updated forecast — Thomas Sonnenshein' },
  ],
}

export const SAMPLE_MEETING: MeetingData = {
  id: 'sample',
  label: 'Sample: Committee meeting',
  fields: {
    meetingName:  'Committee meeting',
    group:        'Audit committee',
    date:         'January 6, 2027',
    time:         '09:00–12:00',
    timeZone:     '(UTC+1) Madrid',
    place:        'Madrid',
    present:      'John Smith, Sarah Wilson',
    inAttendance: 'Louis Smith',
    apologies:    'Michael Jones',
    meetingType:  'Committee meeting',
    signature:    'John Smith, Chair',
    chair:        'John Smith',
    secretary:    'Sarah Wilson',
  },
  agenda: [
    { title: 'Call to order', discussion: '', resolution: '', votes: { for: 0, against: 0, abstained: 0 }, duration: '5 min', presenter: 'John Smith', actions: '' },
  ],
}

export const MEETINGS = [THIS_MEETING, SAMPLE_MEETING]
