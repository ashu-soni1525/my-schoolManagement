const escapePdfText = (text) =>
  String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')

const buildSinglePagePdf = (lines = []) => {
  const sanitizedLines = lines.map((line) => escapePdfText(line)).slice(0, 48)

  const contentRows = ['BT', '/F1 11 Tf', '40 790 Td']
  for (let i = 0; i < sanitizedLines.length; i += 1) {
    const line = sanitizedLines[i]
    if (i === 0) {
      contentRows.push(`(${line}) Tj`)
    } else {
      contentRows.push('0 -15 Td')
      contentRows.push(`(${line}) Tj`)
    }
  }
  contentRows.push('ET')

  const streamData = `${contentRows.join('\n')}\n`

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${Buffer.byteLength(streamData, 'utf8')} >>\nstream\n${streamData}endstream\nendobj\n`,
  ]

  let body = ''
  const offsets = [0]

  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, 'utf8'))
    body += obj
  }

  const header = '%PDF-1.4\n'
  const headerLength = Buffer.byteLength(header, 'utf8')

  const xrefStart = headerLength + Buffer.byteLength(body, 'utf8')

  let xref = `xref\n0 ${objects.length + 1}\n`
  xref += '0000000000 65535 f \n'

  for (let i = 1; i < offsets.length; i += 1) {
    const absoluteOffset = headerLength + offsets[i]
    xref += `${String(absoluteOffset).padStart(10, '0')} 00000 n \n`
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`

  return Buffer.from(`${header}${body}${xref}${trailer}`, 'utf8')
}

module.exports = {
  buildSinglePagePdf,
}
