const PDFDocument = require('pdfkit')

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const SIDE_MARGIN = 40

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0))

const formatDate = (value) => {
  if (!value) return '-'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const getMonthLabel = (month, year) =>
  new Date(Number(year), Number(month) - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  })

const drawRoundedCard = (doc, x, y, width, height, options = {}) => {
  const {
    radius = 18,
    fill = '#FFFFFF',
    stroke = '#D9E2EC',
    lineWidth = 1,
  } = options

  doc
    .save()
    .roundedRect(x, y, width, height, radius)
    .lineWidth(lineWidth)
    .fillAndStroke(fill, stroke)
    .restore()
}

const drawStatCard = (doc, x, y, width, height, label, value, accent) => {
  drawRoundedCard(doc, x, y, width, height, {
    fill: '#FFFFFF',
    stroke: '#E4E7EB',
  })

  doc
    .save()
    .roundedRect(x, y, width, 8, 8)
    .fill(accent)
    .restore()

  doc
    .fillColor('#52606D')
    .font('Helvetica')
    .fontSize(10)
    .text(label, x + 14, y + 18, { width: width - 28 })

  doc
    .fillColor('#102A43')
    .font('Helvetica-Bold')
    .fontSize(17)
    .text(String(value), x + 14, y + 34, { width: width - 28 })
}

const drawTableRow = (doc, x, y, labelWidth, valueWidth, label, value, fill = '#FFFFFF') => {
  doc
    .save()
    .roundedRect(x, y, labelWidth + valueWidth, 30, 10)
    .fill(fill)
    .restore()

  doc
    .fillColor('#486581')
    .font('Helvetica')
    .fontSize(10)
    .text(label, x + 14, y + 10, { width: labelWidth - 20 })

  doc
    .fillColor('#102A43')
    .font('Helvetica-Bold')
    .fontSize(10)
    .text(String(value), x + labelWidth, y + 10, {
      width: valueWidth - 14,
      align: 'right',
    })
}

const buildStaffSalaryInvoicePdf = ({ school, staff, salary }) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 0,
      info: {
        Title: 'Staff Salary Invoice',
        Author: school?.name || 'School SaaS',
        Subject: 'Salary Invoice',
      },
    })

    const chunks = []

    doc.on('data', (chunk) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    const payMonth = getMonthLabel(salary.month, salary.year)
    const invoiceNumber = `SAL-${salary.year}${String(salary.month).padStart(2, '0')}-${
      staff.employee_id || String(staff._id).slice(-6).toUpperCase()
    }`
    const workingDays =
      salary.workingDays ?? Math.max(Number(salary.presentDays || 0) + Number(salary.absentDays || 0), 0)

    doc.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT).fill('#F4F7FB')

    doc.save().rect(0, 0, PAGE_WIDTH, 176).fill('#102A43').restore()
    doc.save().fillOpacity(0.1).circle(495, 48, 74).fill('#FFFFFF').restore()
    doc.save().fillOpacity(0.08).circle(540, 120, 96).fill('#2CB1BC').restore()
    doc.save().fillOpacity(0.12).circle(68, 24, 42).fill('#F0B429').restore()

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(24)
      .text(school?.name || 'School Name', SIDE_MARGIN, 34, { width: 250 })

    doc
      .fillColor('#D9E2EC')
      .font('Helvetica')
      .fontSize(10)
      .text(school?.address || 'School address not available', SIDE_MARGIN, 70, { width: 250 })

    doc
      .fontSize(10)
      .text(
        [school?.email, school?.phone].filter(Boolean).join('   |   ') || 'Contact details not available',
        SIDE_MARGIN,
        101,
        { width: 260 }
      )

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(22)
      .text('Salary Invoice', 330, 38, { width: 220, align: 'right' })

    doc
      .fillColor('#D9E2EC')
      .font('Helvetica')
      .fontSize(10)
      .text(`Invoice No: ${invoiceNumber}`, 330, 74, { width: 220, align: 'right' })
      .text(`Pay Month: ${payMonth}`, 330, 92, { width: 220, align: 'right' })
      .text(`Generated: ${formatDate(salary.generatedAt || new Date())}`, 330, 110, {
        width: 220,
        align: 'right',
      })

    drawRoundedCard(doc, SIDE_MARGIN, 132, PAGE_WIDTH - SIDE_MARGIN * 2, 106, {
      fill: '#FFFFFF',
      stroke: '#D9E2EC',
    })

    doc
      .fillColor('#102A43')
      .font('Helvetica-Bold')
      .fontSize(12)
      .text('Staff Details', 58, 152)

    doc
      .fillColor('#334E68')
      .font('Helvetica-Bold')
      .fontSize(18)
      .text(staff?.user?.name || 'Staff Name', 58, 176, { width: 240 })

    doc
      .fillColor('#52606D')
      .font('Helvetica')
      .fontSize(10)
      .text(`Employee ID: ${staff?.employee_id || '-'}`, 58, 201)
      .text(`Email: ${staff?.user?.email || '-'}`, 58, 218, { width: 240 })

    doc
      .fillColor('#52606D')
      .font('Helvetica')
      .fontSize(10)
      .text(`Designation: ${staff?.designation || '-'}`, 322, 176, { width: 180 })
      .text(`Department: ${staff?.department || '-'}`, 322, 194, { width: 180 })
      .text(`Phone: ${staff?.user?.phone || '-'}`, 322, 212, { width: 180 })

    drawRoundedCard(doc, SIDE_MARGIN, 258, PAGE_WIDTH - SIDE_MARGIN * 2, 84, {
      fill: '#14B8A6',
      stroke: '#14B8A6',
    })

    doc
      .fillColor('#CCFBF1')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text('Net Salary Generated', 60, 280)

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(28)
      .text(salary.generatedSalary, 60, 298)

    doc
      .fillColor('#E6FFFA')
      .font('Helvetica')
      .fontSize(10)
      .text(
        `Based on attendance, Sundays, and stored holidays for ${payMonth}`,
        330,
        300,
        { width: 185, align: 'right' }
      )

    const statY = 362
    const gap = 14
    const statWidth = (PAGE_WIDTH - SIDE_MARGIN * 2 - gap * 3) / 4

    drawStatCard(doc, SIDE_MARGIN, statY, statWidth, 78, 'Base Salary', salary.baseSalary, '#F0B429')
    drawStatCard(
      doc,
      SIDE_MARGIN + statWidth + gap,
      statY,
      statWidth,
      78,
      'Present Days',
      salary.presentDays ?? 0,
      '#2CB1BC'
    )
    drawStatCard(
      doc,
      SIDE_MARGIN + (statWidth + gap) * 2,
      statY,
      statWidth,
      78,
      'Absent Days',
      salary.absentDays ?? 0,
      '#EF4E4E'
    )
    drawStatCard(
      doc,
      SIDE_MARGIN + (statWidth + gap) * 3,
      statY,
      statWidth,
      78,
      'Payable Days',
      salary.payableDays ?? 0,
      '#7C3AED'
    )

    doc
      .fillColor('#102A43')
      .font('Helvetica-Bold')
      .fontSize(13)
      .text('Salary Breakdown', SIDE_MARGIN, 470)

    const tableX = SIDE_MARGIN
    const tableY = 492
    const labelWidth = 260
    const valueWidth = PAGE_WIDTH - SIDE_MARGIN * 2 - labelWidth
    const rows = [
      ['Salary Month', payMonth],
      ['Per Day Salary',salary.perDaySalary],
      // ['Working Days Counted', workingDays],
      ['Present Days', salary.presentDays ?? 0],
      ['Absent Days', salary.absentDays ?? 0],
      ['Sunday Count', salary.sundayCount ?? 0],
      ['Holiday Count', salary.paidHolidayCount ?? 0],
      // ['Generated By', salary.generatedBy?.name || salary.generatedBy?.email || '-'],
      ['Generated On', formatDate(salary.generatedAt || salary.createdAt)],
      ['Final Salary', salary.generatedSalary],
    ]

    rows.forEach((row, index) => {
      drawTableRow(
        doc,
        tableX,
        tableY + index * 34,
        labelWidth,
        valueWidth,
        row[0],
        row[1],
        index % 2 === 0 ? '#FFFFFF' : '#F8FAFC'
      )
    })

    doc
      .save()
      .roundedRect(SIDE_MARGIN, 782, PAGE_WIDTH - SIDE_MARGIN * 2, 34, 12)
      .fill('#EAF2F9')
      .restore()

    doc
      .fillColor('#486581')
      .font('Helvetica')
      .fontSize(9)
      .text(
        'This invoice is system generated from the saved salary record and attendance data.',
        SIDE_MARGIN + 14,
        794,
        {
          width: PAGE_WIDTH - SIDE_MARGIN * 2 - 28,
          align: 'center',
        }
      )

    doc.end()
  })

module.exports = {
  buildStaffSalaryInvoicePdf,
}
