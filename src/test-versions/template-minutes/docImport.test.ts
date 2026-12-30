import { describe, expect, it } from 'vitest'
import { buildTemplate, plainToParas } from './docImport'

const MINUTES = `MINUTES OF THE AUDIT COMMITTEE MEETING

Date: 12 March 2026
Time: 10:00 – 12:00
Venue: Boardroom, 5th floor

Present: J. Smith (Chair), A. Brown, K. Lee
In attendance: M. Green (External auditor)
Apologies: P. White

AGENDA

1. Approval of previous minutes
The minutes were approved. Resolved: approved unanimously.
2. Financial report
Presented by the CFO. Vote: 5 in favour, 0 against.

ACTION ITEMS

Prepare Q2 forecast – CFO – 30 April

Next meeting

The next meeting will be held on 10 June 2026.

Signed: ____________ Chair
Signed: ____________ Secretary
Date: ____________
`

describe('docImport · buildTemplate', () => {
  const { lines, agenda } = buildTemplate(plainToParas(MINUTES))
  const kinds = lines.map(l => l.kind)

  it('keeps the structure in document order', () => {
    expect(kinds).toEqual(['heading', 'fields', 'attendance', 'agenda', 'actions', 'section', 'text', 'signature'])
  })

  it('maps labels to fields and drops the meeting data', () => {
    const fields = lines.find(l => l.kind === 'fields')
    expect(fields?.kind === 'fields' && fields.parts.map(p => p.field)).toEqual(['date', 'time', 'place'])
    expect(JSON.stringify(lines)).not.toContain('Smith')
  })

  it('fills the attendance rows and signers it finds', () => {
    const att = lines.find(l => l.kind === 'attendance')
    expect(att?.kind === 'attendance' && att.rows).toEqual(['present', 'inAttendance', 'apologies'])
    const sig = lines.find(l => l.kind === 'signature')
    expect(sig?.kind === 'signature' && sig.lines?.map(s => s.label)).toEqual(['Chair', 'Secretary', 'Date'])
  })

  it('picks agenda parts from the words used in the items', () => {
    expect(agenda.parts).toEqual(expect.arrayContaining(['discussion', 'resolution', 'votes', 'presenter']))
  })

  it('rejects a file with no text', () => {
    expect(() => buildTemplate([])).toThrow()
  })
})
