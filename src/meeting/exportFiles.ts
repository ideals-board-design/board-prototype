/* Action log export — Figma "Export as PDF / Export as XLSX" menu.
   Prototype-grade, dependency-free:
   - XLSX: a styled one-sheet workbook matching the product's Tasks export
     (title bar, "requested by / export date" rows, green header, thin grey grid),
     packed in an uncompressed zip.
   - PDF: opens the browser's print dialog on a plain table ("Save as PDF"). */

import { formatDue, userById, type ActionGroup } from './actionLogData'

const HEADER = ['Meeting', 'Action', 'Status', 'Assignees', 'Due date']

function tableRows(groups: ActionGroup[]): string[][] {
  const rows: string[][] = [HEADER]
  for (const g of groups) {
    for (const a of g.actions) {
      rows.push([g.name, a.title, a.status, a.assignees.map(id => userById(id).name).join('; '), formatDue(a.due)])
    }
  }
  return rows
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/* ── Download helper ───────────────────────────────────────── */

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

/* ── XLSX ──────────────────────────────────────────────────── */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** Zip with "stored" (uncompressed) entries — enough for Excel to open. */
function zipStore(files: { name: string; data: string }[]): Blob {
  const enc = new TextEncoder()
  const chunks: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0

  const u16 = (v: number) => [v & 0xff, (v >>> 8) & 0xff]
  const u32 = (v: number) => [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff]

  for (const f of files) {
    const name = enc.encode(f.name)
    const data = enc.encode(f.data)
    const crc = crc32(data)
    const local = new Uint8Array([
      ...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21),
      ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0),
      ...name,
    ])
    chunks.push(local, data)
    central.push(new Uint8Array([
      ...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21),
      ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...u16(0),
      ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...name,
    ]))
    offset += local.length + data.length
  }
  const centralSize = central.reduce((n, c) => n + c.length, 0)
  const end = new Uint8Array([
    ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length),
    ...u32(centralSize), ...u32(offset), ...u16(0),
  ])
  return new Blob([...chunks, ...central, end] as BlobPart[], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

const colLetter = (i: number) => String.fromCharCode(65 + i)

/** Who/where the export is for — printed in the sheet's title rows and file name. */
export interface XlsxExportMeta {
  workspace:   string
  requestedBy: string
  date?:       Date
}

const EMPTY = '–' // en dash, as the Tasks export shows empty values

/** ISO date → MM/DD/YYYY (Tasks export format), or an en dash when missing. */
const usDate = (iso: string | null) => {
  if (!iso) return EMPTY
  const [y, m, d] = iso.split('-')
  return `${m}/${d}/${y}`
}

const exportDateLabel = (d: Date) =>
  d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

/** "STAR Enterprises - Action log export - Dec 10, 2026.xlsx" — same pattern as Tasks. */
export const xlsxFileName = (meta: XlsxExportMeta) =>
  `${meta.workspace} - Action log export - ${exportDateLabel(meta.date ?? new Date())}.xlsx`

const XLSX_HEADER = ['Action', 'Meeting', 'Status', 'Due date', 'Created by', 'Assignee', 'Created on', 'Completed on']
/* Column widths (chars) for A (gutter) + the eight table columns B…I. */
const XLSX_WIDTHS = [4.29, 58, 34, 12, 12, 19.29, 40, 12, 13]

/* Cell style ids — indexes into cellXfs in STYLES_XML. */
const S = { title: 1, meta: 2, head: 3, body: 4, text: 5 } as const

/* Tasks export look: Arial 10, grey title bar, brand-green (#3E806B) bars with
   white text, thin #AAAAAA grid. Number format 49 = text ("@"). */
const STYLES_XML = '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  + '<fonts count="3">'
  + '<font><sz val="10"/><color rgb="FF000000"/><name val="Arial"/></font>'
  + '<font><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font>'
  + '<font><b/><sz val="13"/><color rgb="FF000000"/><name val="Arial"/></font>'
  + '</fonts>'
  + '<fills count="4">'
  + '<fill><patternFill patternType="none"/></fill>'
  + '<fill><patternFill patternType="gray125"/></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FFDDDDDD"/><bgColor indexed="64"/></patternFill></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FF3E806B"/><bgColor indexed="64"/></patternFill></fill>'
  + '</fills>'
  + '<borders count="2">'
  + '<border><left/><right/><top/><bottom/><diagonal/></border>'
  + '<border>'
  + ['left', 'right', 'top', 'bottom'].map(s => `<${s} style="thin"><color rgb="FFAAAAAA"/></${s}>`).join('')
  + '<diagonal/></border>'
  + '</borders>'
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + '<cellXfs count="6">'
  + '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
  + '<xf numFmtId="49" fontId="2" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>'
  + '<xf numFmtId="49" fontId="1" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>'
  + '<xf numFmtId="49" fontId="1" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>'
  + '<xf numFmtId="49" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left"/></xf>'
  + '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
  + '</cellXfs>'
  + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
  + '</styleSheet>'

export function toXlsxBlob(groups: ActionGroup[], meta: XlsxExportMeta): Blob {
  const first = 1                              // column B (0-based index 1)
  const last = first + XLSX_HEADER.length - 1  // column I
  const lastCol = colLetter(last)

  const cell = (col: number, row: number, style: number, value?: string) =>
    value === undefined
      ? `<c r="${colLetter(col)}${row}" s="${style}"/>`
      : `<c r="${colLetter(col)}${row}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(value)}</t></is></c>`

  /** One row; `values[i]` fills column first+i, the rest of B…I get the style only (so fills/borders span merges). */
  const row = (r: number, height: number, style: number, values: (string | undefined)[] = []) =>
    `<row r="${r}" ht="${height}" customHeight="1">`
    + Array.from({ length: last - first + 1 }, (_, i) => cell(first + i, r, style, values[i])).join('')
    + '</row>'

  const rows: string[] = [
    `<row r="1" ht="25" customHeight="1"/>`,
    row(2, 30, S.title, [`${meta.workspace} - Action log export`]),
    // Label in B (the wide Action column), value from C — keeps values close like the Tasks export
    row(3, 15, S.meta, ['User who requested report:', meta.requestedBy]),
    row(4, 15, S.meta, ['Date of report export:', exportDateLabel(meta.date ?? new Date())]),
    row(5, 8.25, S.text),
    row(6, 17.1, S.head, XLSX_HEADER),
  ]
  let r = 7
  for (const g of groups) {
    for (const a of g.actions) {
      const assignees = a.assignees.map(id => userById(id).name).join(', ')
      rows.push(row(r++, 17.1, S.body, [
        a.title,
        g.name,
        a.status,
        usDate(a.due),
        userById(a.createdBy).name,
        assignees || EMPTY,
        usDate(a.createdOn),
        usDate(a.completedOn),
      ]))
    }
  }

  const cols = XLSX_WIDTHS.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')
  const merges = [`B2:${lastCol}2`, `C3:${lastCol}3`, `C4:${lastCol}4`, `B5:${lastCol}5`]

  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
  const sheet = `${xml}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`
    + '<sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews>'
    + '<sheetFormatPr defaultRowHeight="12.75"/>'
    + `<cols>${cols}</cols>`
    + `<sheetData>${rows.join('')}</sheetData>`
    + `<mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`
    + '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>'
    + '<pageSetup orientation="landscape"/>'
    + '</worksheet>'

  return zipStore([
    { name: '[Content_Types].xml', data: `${xml}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>` },
    { name: '_rels/.rels', data: `${xml}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: 'xl/workbook.xml', data: `${xml}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Action log export" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: `${xml}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: 'xl/styles.xml', data: `${xml}${STYLES_XML}` },
    { name: 'xl/worksheets/sheet1.xml', data: sheet },
  ])
}

/* ── PDF (print to PDF) ────────────────────────────────────── */

export function printAsPdf(groups: ActionGroup[]) {
  const rows = tableRows(groups)
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Action log</title>
<style>body{font-family:system-ui,sans-serif;font-size:12px;margin:24px}h1{font-size:16px}table{border-collapse:collapse;width:100%}
th,td{border-bottom:1px solid #ddd;padding:6px 8px;text-align:left}th{background:#f4f4f4}</style></head>
<body><h1>Action log</h1><table>${rows.map((r, i) => `<tr>${r.map(c => (i ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`)).join('')}</tr>`).join('')}</table></body></html>`
  const frame = document.createElement('iframe')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(frame)
  const doc = frame.contentDocument!
  doc.open(); doc.write(html); doc.close()
  frame.contentWindow!.focus()
  frame.contentWindow!.print()
  setTimeout(() => frame.remove(), 1000)
}
