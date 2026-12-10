const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);

  // Neutralize CSV formula injection (Excel / Google Sheets DDE & formula execution)
  if (FORMULA_PREFIX_REGEX.test(str)) {
    str = `'${str}`;
  }

  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsv(headers, rows) {
  const headerLine = headers.map((h) => escapeCsvCell(h.label)).join(',');
  const dataLines = rows.map((row) => headers.map((h) => escapeCsvCell(row[h.key])).join(','));
  return [headerLine, ...dataLines].join('\n');
}

function escapePdfText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, ' ');
}

/**
 * Generates a valid, standards-compliant PDF 1.4 document buffer
 * with zero external ESM/native dependencies.
 */
async function buildPdfBuffer({ title, subtitle, summaryLines = [], rows = [], columns = [] }) {
  const lines = [`Munsi — ${title}`];
  if (subtitle) lines.push(subtitle);
  if (summaryLines.length > 0) {
    lines.push('');
    lines.push(...summaryLines);
  }
  if (columns.length > 0) {
    lines.push('');
    lines.push(columns.map((c) => c.label).join(' | '));
    lines.push('-'.repeat(70));
    for (const row of rows.slice(0, 45)) {
      lines.push(columns.map((c) => String(row[c.key] ?? '')).join(' | '));
    }
  }

  let contentStream = 'BT\n/F1 11 Tf\n40 760 Td\n15 TL\n';
  lines.forEach((line, idx) => {
    const safe = escapePdfText(line);
    contentStream += idx === 0 ? `(${safe}) Tj\n` : `T* (${safe}) Tj\n`;
  });
  contentStream += 'ET';

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(contentStream, 'utf8')} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}

module.exports = {
  escapeCsvCell,
  buildCsv,
  buildPdfBuffer,
};
