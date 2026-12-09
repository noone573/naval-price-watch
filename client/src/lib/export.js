const WIN_ANSI = { '\u2013': 0o226, '\u2014': 0o227, '\u2018': 0o221, '\u2019': 0o222, '\u201c': 0o223, '\u201d': 0o224, '\u2026': 0o205, '\u2022': 0o225 };
function pdfText(s, { ascii = false } = {}) {
  let t = String(s ?? '').replace(/₱/g, 'PHP ').replace(/▲/g, '+').replace(/▼/g, '-');
  if (ascii) t = t.replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u2026/g, '...');
  return t.replace(/[\\()]/g, (c) => '\\' + c).replace(/[^\x20-\x7E]/g, (c) => {
    const code = ascii ? null : WIN_ANSI[c] ?? (c.charCodeAt(0) >= 0xa0 && c.charCodeAt(0) <= 0xff ? c.charCodeAt(0) : null);
    return code == null ? '?' : '\\' + code.toString(8).padStart(3, '0');
  });
}
function textWidth(s, size) { return String(s).length * size * 0.5; }

export function buildPdf({ title, subtitle = '', notes = [], columns, rows }) {
  const PW = 842, PH = 595, M = 36, size = 9, lh = 14;
  const colW = columns.map((c) => c.width || 1);
  const totalW = colW.reduce((a, b) => a + b, 0);
  const avail = PW - 2 * M;
  const need = columns.map((c, i) => rows.reduce((mx, r) => Math.max(mx, String(r[i] ?? '').length), String(c.label).length) * size * 0.5 + 14);
  const spare = avail - need.reduce((a, b) => a + b, 0);
  const widths = spare >= 0 ? need.map((n, i) => n + spare * (colW[i] / totalW)) : colW.map((w) => (w / totalW) * avail);
  const pages = [];
  let ops = []; let y = PH - M; let pageNo = 0;
  const fit = (s, w) => { s = String(s ?? ''); const max = Math.floor(w / (size * 0.5)) - 1; return s.length > max ? s.slice(0, Math.max(1, max - 3)) + '...' : s; };
  const text = (x, yy, s, f = 'F1', sz = size) => ops.push(`BT /${f} ${sz} Tf ${x.toFixed(1)} ${yy.toFixed(1)} Td (${pdfText(s)}) Tj ET`);
  const header = () => {
    pageNo++;
    if (pageNo === 1) {
      text(M, y - 14, title, 'F2', 15); y -= 30;
      if (subtitle) { text(M, y, subtitle, 'F1', 9.5); y -= 16; }
      notes.forEach((n) => { text(M, y, n, 'F1', 8); y -= 12; });
      y -= 6;
    }
    ops.push('0.92 0.94 0.97 rg'); ops.push(`${M} ${y - 5} ${PW - 2 * M} ${lh + 2} re f`); ops.push('0 0 0 rg');
    let x = M + 4;
    columns.forEach((c, i) => { const s = fit(c.label, widths[i]); text(c.num ? x + widths[i] - 8 - textWidth(s, size) : x, y, s, 'F2'); x += widths[i]; });
    y -= lh + 4;
  };
  const footer = () => { text(M, 20, `${title} - page ${pageNo}`, 'F1', 7.5); text(PW - M - 220, 20, 'Naval Public Market Price Watch', 'F1', 7.5); };
  header();
  if (!rows.length) { text(M, y, 'No records for this selection.'); }
  rows.forEach((r, ri) => {
    if (y < M + 24) { footer(); pages.push(ops.join('\n')); ops = []; y = PH - M; header(); }
    if (ri % 2) { ops.push('0.97 0.97 0.97 rg'); ops.push(`${M} ${y - 4} ${PW - 2 * M} ${lh} re f`); ops.push('0 0 0 rg'); }
    let x = M + 4;
    columns.forEach((c, i) => { const s = fit(r[i], widths[i]); text(c.num ? x + widths[i] - 8 - textWidth(s, size) : x, y, s); x += widths[i]; });
    y -= lh;
  });
  footer(); pages.push(ops.join('\n'));

  const objs = [];
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  const kids = [];
  pages.forEach((content, i) => {
    const pid = 5 + i * 2, cid = 6 + i * 2; kids.push(`${pid} 0 R`);
    objs[pid] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cid} 0 R >>`;
    objs[cid] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });
  objs[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages.length} >>`;
  let out = '%PDF-1.4\n'; const offs = [];
  for (let i = 1; i < objs.length; i++) { offs[i] = out.length; out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
  const xref = out.length;
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n` + offs.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R /Info << /Title (${pdfText(title, { ascii: true })}) /Producer (Price Watch) >> >>\nstartxref\n${xref}\n%%EOF`;
  const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
  return new Blob([bytes], { type: 'application/pdf' });
}

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function zip(files) {
  const enc = new TextEncoder(); const parts = []; const central = []; let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name); const data = enc.encode(f.data); const crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const cSize = central.reduce((a, b) => a + b.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cSize, true); e.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const x = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
function colName(i) { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }

export function buildXlsx({ sheetName = 'Report', title, notes = [], columns, rows }) {
  const all = [];
  if (title) all.push([{ v: title, b: true }]);
  notes.forEach((n) => all.push([{ v: n }]));
  if (title || notes.length) all.push([]);
  all.push(columns.map((c) => ({ v: c.label, b: true })));
  rows.forEach((r) => all.push(r.map((v, i) => ({ v, n: columns[i].num && typeof v === 'number', d2: columns[i].money || columns[i].pct }))));
  const sheetRows = all.map((r, ri) => `<row r="${ri + 1}">${r.map((c, ci) => {
    const ref = colName(ci) + (ri + 1);
    if (c.v == null || c.v === '') return '';
    if (c.n) return `<c r="${ref}"${c.d2 ? ' s="2"' : ''}><v>${c.v}</v></c>`;
    return `<c r="${ref}" t="inlineStr"${c.b ? ' s="1"' : ''}><is><t xml:space="preserve">${x(c.v)}</t></is></c>`;
  }).join('')}</row>`).join('');
  const cols = columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.max(10, Math.min(48, (c.width || 1) * 12))}" customWidth="1"/>`).join('');
  const files = [
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${x(sheetName.slice(0, 31).replace(/[\\/?*[\]:]/g, ' '))}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
    { name: 'xl/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf fontId="1" applyFont="1" xfId="0"/><xf numFmtId="164" applyNumberFormat="1" xfId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' },
    { name: 'xl/worksheets/sheet1.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${cols}</cols><sheetData>${sheetRows}</sheetData></worksheet>` },
  ];
  return zip(files);
}
