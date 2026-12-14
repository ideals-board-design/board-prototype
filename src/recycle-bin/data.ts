/* Recycle bin — prototype data (Figma Documents file, section 4901-12614) */

export type ItemFormat = 'folder' | 'word' | 'pdf' | 'image' | 'xlsx' | 'task'

/** How a restore of this item plays out in the prototype. */
export type RestoreCase =
  | { kind: 'ok' }
  | { kind: 'folder-gone'; folder: string }      // original folder deleted → Restore to…
  | { kind: 'meeting-gone'; meeting: string }    // meeting deleted → Restore to…
  | { kind: 'name-taken'; newName: string }      // same name exists → confirm rename
  | { kind: 'fail-once' }                        // first attempt fails → Retry toast

export interface BinItem {
  id:          string
  name:        string
  format:      ItemFormat
  deletedFrom: string
  deletedOn:   string
  /** ISO date used for sorting by "Deleted on" */
  deletedSort: string
  deletedBy:   string
  avatar:      string
  size:        string
  addedOn:     string
  restore:     RestoreCase
}

const av = (n: number) => `https://i.pravatar.cc/48?img=${n}`

export const INITIAL_ITEMS: BinItem[] = [
  { id: '1',  name: 'Board pack – Q4 2026',                                format: 'folder', deletedFrom: 'Documents',                     deletedOn: 'Yesterday, 11:27', deletedSort: '2026-12-13T11:27', deletedBy: 'Leonid Kaliukh',  avatar: av(12), size: '–',        addedOn: 'Mar 12, 2026', restore: { kind: 'ok' } },
  { id: '2',  name: 'Agenda – December 2026 Board Meeting',                format: 'word',   deletedFrom: 'Meetings / Agenda',             deletedOn: 'Dec 2, 2026',      deletedSort: '2026-12-02',       deletedBy: 'Felix Schneider', avatar: av(15), size: '128 KB',   addedOn: 'Nov 20, 2026', restore: { kind: 'ok' } },
  { id: '3',  name: 'Distribute new policy across departments',            format: 'task',   deletedFrom: 'Tasks',                         deletedOn: 'Dec 1, 2026',      deletedSort: '2026-12-01',       deletedBy: 'Alexa Demchenko', avatar: av(45), size: '–',        addedOn: 'Oct 14, 2026', restore: { kind: 'ok' } },
  { id: '4',  name: 'Financial Report for Fiscal Year 2025.pdf',           format: 'pdf',    deletedFrom: 'Documents / Financial Reports', deletedOn: 'Nov 23, 2026',     deletedSort: '2026-11-23',       deletedBy: 'Leonid Kaliukh',  avatar: av(12), size: '2.5 MB',   addedOn: 'Mar 9, 2026',  restore: { kind: 'name-taken', newName: 'Financial Report for Fiscal Year 2025 (1).pdf' } },
  { id: '5',  name: 'Agenda – November 2026 Board Meeting.pdf',            format: 'pdf',    deletedFrom: 'Meetings / Agenda',             deletedOn: 'Nov 18, 2026',     deletedSort: '2026-11-18',       deletedBy: 'Nozomi Tsurumi',  avatar: av(32), size: '1.2 MB',   addedOn: 'Nov 18, 2026', restore: { kind: 'meeting-gone', meeting: 'November 2026 Board Meeting' } },
  { id: '6',  name: 'Legal ESpana.png',                                    format: 'image',  deletedFrom: 'Documents / Legal',             deletedOn: 'Nov 11, 2026',     deletedSort: '2026-11-11',       deletedBy: 'Oksana Prus',     avatar: av(44), size: '85.96 KB', addedOn: 'Oct 31, 2026', restore: { kind: 'folder-gone', folder: 'Legal' } },
  { id: '7',  name: 'Follow up with the external auditors',                format: 'task',   deletedFrom: 'Tasks',                         deletedOn: 'Nov 4, 2026',      deletedSort: '2026-11-04',       deletedBy: 'Keegan Chua',     avatar: av(53), size: '–',        addedOn: 'Sep 2, 2026',  restore: { kind: 'ok' } },
  { id: '8',  name: 'Suppliers & Vendors',                                 format: 'folder', deletedFrom: 'Documents',                     deletedOn: 'Nov 2, 2026',      deletedSort: '2026-11-02',       deletedBy: 'Johnny Mago',     avatar: av(59), size: '–',        addedOn: 'Aug 6, 2026',  restore: { kind: 'ok' } },
  { id: '9',  name: 'New Ideals Demo Project – Documents overview.xlsx',   format: 'xlsx',   deletedFrom: 'Documents / 1GB of data',       deletedOn: 'Oct 31, 2026',     deletedSort: '2026-10-31',       deletedBy: 'Johnny Mago',     avatar: av(59), size: '37.58 MB', addedOn: 'Oct 27, 2026', restore: { kind: 'ok' } },
  { id: '10', name: 'Agenda – January 2027 Board Meeting.pdf',             format: 'pdf',    deletedFrom: 'Meetings / Agenda',             deletedOn: 'Oct 30, 2026',     deletedSort: '2026-10-30',       deletedBy: 'Felix Schneider', avatar: av(15), size: '340 KB',   addedOn: 'Oct 28, 2026', restore: { kind: 'ok' } },
  { id: '11', name: 'Archive 2025',                                        format: 'folder', deletedFrom: 'Documents',                     deletedOn: 'Oct 29, 2026',     deletedSort: '2026-10-29',       deletedBy: 'Alexa Demchenko', avatar: av(45), size: '–',        addedOn: 'Jan 14, 2026', restore: { kind: 'fail-once' } },
]

/* ── Documents folder tree for "Restore to…" ─────────────── */
export interface FolderNode {
  id:        string
  name:      string
  children?: FolderNode[]
}

export const DOCUMENTS_TREE: FolderNode[] = [
  {
    id: 'f-fin', name: 'Financial Reports', children: [
      { id: 'f-gov', name: 'Goverment Report', children: [{ id: 'f-gov-25', name: '2025' }, { id: 'f-gov-26', name: '2026' }] },
      { id: 'f-laws', name: 'Laws & Conditions', children: [{ id: 'f-laws-arch', name: 'Archive' }] },
      { id: 'f-issues', name: 'Law Issues', children: [{ id: 'f-reg', name: 'Regulations' }] },
    ],
  },
  { id: 'f-priv', name: 'Privacy & Policy Legacy', children: [{ id: 'f-priv-gdpr', name: 'GDPR' }] },
  { id: 'f-q', name: 'Quarterly Earning Results', children: [{ id: 'f-q1', name: 'Q1 2026' }, { id: 'f-q2', name: 'Q2 2026' }] },
]
