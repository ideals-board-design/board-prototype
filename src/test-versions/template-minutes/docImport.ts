/* "Upload a file" → template.
   Reads the uploaded document in the browser (TXT / MD / RTF / DOCX / PDF),
   turns it into paragraphs that know whether they are headings, and maps that
   structure onto template lines: known labels become fields, known sections
   become blocks (agenda, attendance, action items, signatures), every other
   heading becomes a section. The meeting's own content (names, discussion)
   is not copied — only the structure. No server, no dependencies. */

import {
  ATTENDANCE_OPTIONS, uid,
  type AgendaConfig, type AgendaPart, type FieldKey, type LinePart, type SignatureEntry, type TemplateLine,
} from './templateData'

export interface Para { text: string; level: number }   // level 0 = body, 1–3 = heading
export interface ImportResult { lines: TemplateLine[]; agenda: AgendaConfig; found: string[] }

/* ---------------------------------------------------------------- reading */

export async function readDocument(file: File): Promise<Para[]> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (ext === 'docx') return readDocx(await file.arrayBuffer())
  if (ext === 'pdf') return readPdf(await file.arrayBuffer())
  if (ext === 'rtf') return plainToParas(stripRtf(await file.text()))
  if (ext === 'doc') throw new Error('Old .doc files can’t be read. Save it as DOCX or PDF and try again.')
  return plainToParas(await file.text())
}

/* Plain text: markdown "#" headings, ALL CAPS lines and short lines followed
   by a blank line count as headings. */
export function plainToParas(text: string): Para[] {
  const raw = text.replace(/\r\n?/g, '\n').split('\n')
  const out: Para[] = []
  raw.forEach((line, i) => {
    const t = line.trim()
    if (!t || /^[-=_*]{3,}$/.test(t)) return
    const md = /^(#{1,3})\s+(.*)$/.exec(t)
    if (md) { out.push({ text: md[2].trim(), level: md[1].length }); return }
    const letters = t.replace(/[^A-Za-z]/g, '')
    const caps = letters.length >= 3 && letters === letters.toUpperCase() && t.length <= 80
    const isolated = t.length <= 60 && !/[.:;,]$/.test(t) && !raw[i + 1]?.trim() && !/^\d+[.)]/.test(t) && !/[:–—]|\s-\s/.test(t) && t.split(/\s+/).length <= 8
    out.push({ text: t, level: caps ? 1 : isolated && i < raw.length - 1 ? 2 : 0 })
  })
  return out
}

const stripRtf = (s: string) =>
  s.replace(/\\par[d]?/g, '\n').replace(/\{\\\*[^}]*\}/g, '').replace(/\\'[0-9a-f]{2}/gi, '')
    .replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '')

/* --- zip (DOCX is a zip archive) --- */

/* Browsers reject bytes after the end of the compressed data (PDF streams
   often end with a line break), so keep what was inflated before the error. */
async function inflate(data: Uint8Array, format: 'deflate' | 'deflate-raw'): Promise<Uint8Array> {
  const reader = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream(format)).getReader()
  const chunks: Uint8Array[] = []
  try {
    for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value) }
  } catch (e) { if (!chunks.length) throw e }
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0))
  chunks.reduce((at, c) => { out.set(c, at); return at + c.length }, 0)
  return out
}

async function unzipEntry(buf: ArrayBuffer, name: string): Promise<string | null> {
  const v = new DataView(buf)
  const bytes = new Uint8Array(buf)
  let eocd = -1
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) return null
  const count = v.getUint16(eocd + 10, true)
  let p = v.getUint32(eocd + 16, true)
  const dec = new TextDecoder()
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break
    const method = v.getUint16(p + 10, true)
    const size = v.getUint32(p + 20, true)
    const nameLen = v.getUint16(p + 28, true)
    const extraLen = v.getUint16(p + 30, true)
    const commentLen = v.getUint16(p + 32, true)
    const local = v.getUint32(p + 42, true)
    const entry = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen))
    if (entry === name) {
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true)
      const data = bytes.subarray(start, start + size)
      return dec.decode(method === 0 ? data : await inflate(data, 'deflate-raw'))
    }
    p += 46 + nameLen + extraLen + commentLen
  }
  return null
}

async function readDocx(buf: ArrayBuffer): Promise<Para[]> {
  const xml = await unzipEntry(buf, 'word/document.xml')
  if (!xml) throw new Error('This DOCX file looks damaged.')
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  const out: Para[] = []
  for (const p of Array.from(doc.getElementsByTagNameNS(W, 'p'))) {
    const text = Array.from(p.getElementsByTagNameNS(W, 't')).map(t => t.textContent).join('').trim()
    if (!text) continue
    const style = p.getElementsByTagNameNS(W, 'pStyle')[0]?.getAttributeNS(W, 'val') ?? ''
    const heading = /^(title|heading\s?(\d))/i.exec(style)
    let level = heading ? (heading[2] ? Math.min(3, Number(heading[2])) : 1) : 0
    if (!level) {
      // a whole paragraph in bold that reads like a title counts as a heading
      const runs = Array.from(p.getElementsByTagNameNS(W, 'r')).filter(r => r.getElementsByTagNameNS(W, 't')[0]?.textContent?.trim())
      const bold = runs.length > 0 && runs.every(r => r.getElementsByTagNameNS(W, 'b').length > 0)
      if (bold && text.length <= 80 && !text.includes(':')) level = 2
    }
    out.push({ text, level })
  }
  return out
}

/* --- PDF: text from content streams, headings by font size --- */

const latin1 = new TextDecoder('latin1')

function pdfString(s: string): string {
  return s.replace(/\\([nrtbf()\\]|[0-7]{1,3})/g, (_, c: string) =>
    /^[0-7]/.test(c) ? String.fromCharCode(parseInt(c, 8)) : ({ n: '\n', r: '', t: ' ', b: '', f: '' } as Record<string, string>)[c] ?? c)
}

async function readPdf(buf: ArrayBuffer): Promise<Para[]> {
  const bytes = new Uint8Array(buf)
  const src = latin1.decode(bytes)
  const streams: string[] = []
  const re = /stream\r?\n/g
  let m: RegExpExecArray | null
  while ((m = re.exec(src))) {
    const start = m.index + m[0].length
    const end = src.indexOf('endstream', start)
    if (end < 0) break
    const dict = src.slice(Math.max(0, m.index - 400), m.index)
    let stop = end
    while (stop > start && (bytes[stop - 1] === 10 || bytes[stop - 1] === 13)) stop--   // EOL before "endstream"
    const data = bytes.subarray(start, stop)
    try {
      streams.push(/FlateDecode/.test(dict.slice(dict.lastIndexOf('<<'))) ? latin1.decode(await inflate(data, 'deflate')) : latin1.decode(data))
    } catch { /* image or unsupported stream */ }
    re.lastIndex = end
  }
  const lines: { text: string; size: number }[] = []
  for (const s of streams) {
    if (!/BT[\s\S]*?ET/.test(s)) continue
    let size = 12
    let cur = ''
    const flush = () => { const t = cur.replace(/\s+/g, ' ').trim(); if (t) lines.push({ text: t, size }); cur = '' }
    const tok = /\/[\w.+-]+\s+([\d.]+)\s+Tf|\(((?:\\.|[^\\)])*)\)\s*Tj|\[((?:\\.|[^\]])*)\]\s*TJ|(T\*|Td|TD|ET|')/g
    let t: RegExpExecArray | null
    while ((t = tok.exec(s))) {
      if (t[1]) { const next = parseFloat(t[1]); if (next !== size) flush(); size = next }
      else if (t[2] !== undefined) cur += pdfString(t[2])
      else if (t[3] !== undefined) {
        t[3].replace(/\(((?:\\.|[^\\)])*)\)|(-?\d+\.?\d*)/g, (_, str: string | undefined, num: string | undefined) => {
          if (str !== undefined) cur += pdfString(str)
          else if (num && Number(num) < -200) cur += ' '
          return ''
        })
      } else flush()
    }
    flush()
  }
  const text = lines.filter(l => /[A-Za-z]{2}/.test(l.text))
  if (!text.length) throw new Error('No readable text found in this PDF. It may be a scan — try a DOCX or TXT file.')
  const sizes = text.map(l => l.size).sort((a, b) => a - b)
  const body = sizes[Math.floor(sizes.length / 2)]
  return text.map(l => ({ text: l.text, level: l.size >= body * 1.45 ? 1 : l.size >= body * 1.12 ? 2 : 0 }))
}

/* ---------------------------------------------------------------- mapping */

const LABELS: [RegExp, FieldKey][] = [
  [/^(time\s?zone|tz)$/, 'timeZone'],
  [/^(date|meeting date|date of meeting)$/, 'date'],
  [/^(time|start time|meeting time|hours?)$/, 'time'],
  [/^(place|venue|location|held at|where|address)$/, 'place'],
  [/^(group|committee|board|body)$/, 'group'],
  [/^(meeting|meeting name|title|subject)$/, 'meetingName'],
  [/^(chair|chairperson|chairman|chairwoman|chaired by|presiding)$/, 'chair'],
  [/^(secretary|minutes taken by|minute taker|recorded by|minuted by)$/, 'secretary'],
  [/^(present|members present|attendees|attended by|directors present|participants)$/, 'present'],
  [/^(in attendance|also present|guests|also attending|invitees|observers)$/, 'inAttendance'],
  [/^(apologies|absent|apologies for absence|regrets|not present|excused)$/, 'apologies'],
]
const fieldFor = (label: string): FieldKey | undefined => {
  const l = label.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim()
  return LABELS.find(([re]) => re.test(l))?.[1]
}

type Block = 'agenda' | 'attendance' | 'actions' | 'signature'
const BLOCK_RE: [RegExp, Block][] = [
  [/\b(action items?|actions|follow[- ]?ups?|action log|tasks)\b/i, 'actions'],
  [/\b(signatures?|signed|sign[- ]off|approved by|confirmed by)\b/i, 'signature'],
  [/\b(attendance|attendees|present|participants|members present|apologies)\b/i, 'attendance'],
  [/\b(agenda|items? of business|order of business|proceedings|business of the meeting|matters? discussed|minutes of proceedings)\b/i, 'agenda'],
]
const blockFor = (heading: string): Block | undefined =>
  heading.length <= 60 ? BLOCK_RE.find(([re]) => re.test(heading))?.[1] : undefined

const isNumbered = (t: string) => /^(\d+(\.\d+)*[.)]?|[ivx]+[.)]|item \d+)\s+\S/i.test(t)
const looksLikeTitle = (t: string) => /\bminutes\b|\bmeeting\b/i.test(t) && t.length <= 120
const FIELD_LABEL = /^([A-Za-z][A-Za-z /()&-]{1,30}?)\s*[:–—-]\s*(.*)$/

/* Which agenda parts the source uses, judged from words inside the agenda. */
function agendaParts(text: string): AgendaPart[] {
  const t = text.toLowerCase()
  const parts: AgendaPart[] = ['discussion']
  if (/\bresol(ved|ution)|\bdecision|\bagreed|\bapproved\b/.test(t)) parts.push('resolution')
  if (/\bvot(e|ed|ing)|\bin favou?r\b|\bagainst\b|\babstain/.test(t)) parts.push('votes')
  if (/\bpresent(er|ed by)|\bpresented\b|\blead:/.test(t)) parts.push('presenter')
  if (/\b\d+\s?(min|mins|minutes)\b|\bduration\b/.test(t)) parts.push('duration')
  if (/\baction(s| items?)?\b|\bowner\b|\bdue\b/.test(t)) parts.push('actions')
  return parts
}

export function buildTemplate(paras: Para[]): ImportResult {
  const lines: TemplateLine[] = []
  const found = new Set<string>()
  const used = new Set<FieldKey>()
  const has = (k: TemplateLine['kind']) => lines.some(l => l.kind === k)
  let agendaText = ''
  let mode: Block | 'section' | 'top' = 'top'
  let sectionBody = 0
  let blockLevel = 1   // heading level that opened the current block
  let pendingFields: LinePart[] = []

  const flushFields = () => {
    if (!pendingFields.length) return
    // up to three short fields on one line, like "Date: … Time: … Place: …"
    for (let i = 0; i < pendingFields.length; i += 3) lines.push({ id: uid(), kind: 'fields', parts: pendingFields.slice(i, i + 3) })
    pendingFields = []
  }
  const addBlock = (b: Block) => {
    flushFields()
    if (b === 'attendance' && has('attendance')) return
    if (b === 'agenda' && has('agenda')) return
    if (b === 'actions' && has('actions')) return
    if (b === 'signature' && has('signature')) return
    if (b === 'agenda') lines.push({ id: uid(), kind: 'agenda' })
    if (b === 'attendance') lines.push({ id: uid(), kind: 'attendance', layout: 'lines', rows: [] })
    if (b === 'actions') lines.push({ id: uid(), kind: 'actions' })
    if (b === 'signature') lines.push({ id: uid(), kind: 'signature', layout: 'row', lines: [] })
    found.add({ agenda: 'agenda', attendance: 'attendance', actions: 'action items', signature: 'signatures' }[b])
  }
  const attendanceRow = (k: FieldKey) => {
    const block = lines.find(l => l.kind === 'attendance')
    if (block && block.kind === 'attendance' && !block.rows!.includes(k)) block.rows!.push(k)
  }
  const signer = (label: string) => {
    const block = lines.find(l => l.kind === 'signature')
    if (!block || block.kind !== 'signature') return
    const kind: SignatureEntry['kind'] = /^date\b/i.test(label) ? 'date' : 'sign'
    const clean = kind === 'date' ? 'Date' : label.replace(/[_.…]{2,}/g, '').replace(/^(signed|signature)\s*[:\-–]?\s*/i, '').replace(/[:\-–]\s*$/, '').trim()
    if (!clean || clean.length > 40 || block.lines!.some(s => s.label.toLowerCase() === clean.toLowerCase())) return
    block.lines!.push({ id: uid('sign'), kind, label: clean })
  }

  paras.forEach((p, i) => {
    const t = p.text.trim()

    /* document title → heading with the meeting name */
    if (i < 4 && !has('heading') && (p.level === 1 || looksLikeTitle(t)) && !FIELD_LABEL.test(t)) {
      const prefix = /^(minutes( of the)?|meeting minutes)\b/i.exec(t)
      lines.push(prefix
        ? { id: uid(), kind: 'heading', text: prefix[1] ? 'Minutes of the' : `${prefix[0].replace(/^./, c => c.toUpperCase())}:`, field: 'meetingName' }
        : { id: uid(), kind: 'heading', text: 'Meeting minutes:', field: 'meetingName' })
      used.add('meetingName'); found.add('title')
      return
    }

    /* headings → blocks or sections */
    if (p.level > 0 && !FIELD_LABEL.test(t)) {
      const b = blockFor(t)
      if (b) { addBlock(b); mode = b; blockLevel = p.level; return }
      // item titles sit one level below "Agenda" (or are numbered); the same level closes it
      if (mode === 'agenda' && (p.level > blockLevel || isNumbered(t))) { agendaText += `${t}\n`; return }
      if (/^(any other business|aob|close|closure|meeting closed|next meeting)/i.test(t) && has('agenda') && mode === 'agenda') { agendaText += `${t}\n`; return }
      flushFields()
      lines.push({ id: uid(), kind: 'section', text: t.replace(/^\d+(\.\d+)*[.)]?\s+/, '') })
      found.add('sections')
      mode = 'section'; sectionBody = 0
      return
    }

    /* "Label: value" → a field (the value is meeting data, so it's dropped) */
    const lv = FIELD_LABEL.exec(t)
    const key = lv ? fieldFor(lv[1]) : undefined
    if (lv && key) {
      if (mode === 'signature') { signer(lv[1]); return }
      if (ATTENDANCE_OPTIONS.includes(key) && key !== 'chair' && key !== 'secretary') {
        if (!has('attendance')) addBlock('attendance')
        attendanceRow(key)
        if (mode === 'top') mode = 'attendance'
        return
      }
      if (!used.has(key)) {
        used.add(key); found.add('fields')
        pendingFields.push({ label: `${lv[1].trim().replace(/^./, c => c.toUpperCase())}:`, field: key })
        if (pendingFields.length >= 3 || !FIELD_LABEL.test(paras[i + 1]?.text ?? '')) flushFields()
      }
      return
    }

    if (mode === 'signature') { if (/[_.…]{3,}|signed|signature|chair|secretary|date/i.test(t)) signer(t); return }

    /* numbered items at the top level mean the agenda starts here */
    if (isNumbered(t) && t.length <= 120 && (mode === 'top' || mode === 'agenda')) {
      if (!has('agenda')) addBlock('agenda')
      mode = 'agenda'; agendaText += `${t}\n`; return
    }
    if (mode === 'agenda') { agendaText += `${t}\n`; return }
    if (mode === 'attendance' || mode === 'actions') return

    /* "Signed: ______ (Chair)" lines without a heading */
    if (/^(signed|signature)\b|_{5,}/i.test(t)) { addBlock('signature'); mode = 'signature'; signer(t); return }

    /* body text: keep the first short paragraph of a section as an editable hint */
    if (mode === 'section' && sectionBody === 0 && t.length <= 240) {
      lines.push({ id: uid(), kind: 'text', text: t })
      sectionBody++
    }
  })
  flushFields()

  /* a block with nothing detected inside gets the usual defaults */
  for (const l of lines) {
    if (l.kind === 'attendance' && !l.rows!.length) delete l.rows
    if (l.kind === 'signature' && !l.lines!.length) delete l.lines
  }
  if (!lines.length) throw new Error('We couldn’t find any structure in this file. Try a document with headings.')
  if (!has('heading')) lines.unshift({ id: uid(), kind: 'heading', text: 'Meeting minutes:', field: 'meetingName' })
  if (!has('agenda')) {
    // minutes always have items — put them after the details and attendance
    const at = lines.findIndex(l => l.kind === 'section' || l.kind === 'actions' || l.kind === 'signature')
    lines.splice(at < 0 ? lines.length : at, 0, { id: uid(), kind: 'agenda' })
  }

  return { lines, agenda: { layout: 'table', parts: agendaParts(agendaText) }, found: [...found] }
}

export async function importTemplate(file: File): Promise<ImportResult> {
  return buildTemplate(await readDocument(file))
}
