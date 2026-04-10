const mongoose = require('mongoose')
const multer = require('multer')
const asyncHandler = require('../../utils/asyncHandler')
const { AppError } = require('../../utils/AppError')
const response = require('../../utils/response')
const examWorkflowService = require('./exam.workflow.service')
const { buildSinglePagePdf } = require('../../utils/simplePdf')

const upload = multer({ storage: multer.memoryStorage() })

const parseCsvLine = (line) => {
  const result = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]

    if (char === '"') {
      const next = line[i + 1]
      if (inQuotes && next === '"') {
        current += '"'
        i += 1
      } else {
        inQuotes = !inQuotes
      }
      continue
    }

    if (char === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
      continue
    }

    current += char
  }

  result.push(current.trim())
  return result
}

const parseBulkCsv = (buffer) => {
  const raw = String(buffer || '')
    .replace(/\r/g, '')
    .trim()

  if (!raw) {
    throw new AppError(422, 'Uploaded CSV is empty')
  }

  const lines = raw.split('\n').filter(Boolean)
  if (lines.length < 2) {
    throw new AppError(422, 'CSV must contain header and at least one row')
  }

  const headers = parseCsvLine(lines[0]).map((header) => header.toLowerCase().trim())
  const studentIdIndex = headers.findIndex((h) => ['student_id', 'studentid'].includes(h))
  const marksIndex = headers.findIndex((h) => ['marks', 'marks_obtained', 'score'].includes(h))

  if (studentIdIndex === -1 || marksIndex === -1) {
    throw new AppError(422, 'CSV must include student_id and marks columns')
  }

  const marks = []

  for (let i = 1; i < lines.length; i += 1) {
    const cells = parseCsvLine(lines[i])
    const studentId = cells[studentIdIndex]
    const marksValue = cells[marksIndex]

    if (!studentId || marksValue === undefined || marksValue === '') {
      continue
    }

    marks.push({
      student_id: studentId,
      marks: Number(marksValue),
    })
  }

  if (marks.length === 0) {
    throw new AppError(422, 'No valid marks rows found in CSV file')
  }

  return marks
}

const getSchoolId = (req) => {
  const schoolId = req.schoolId || req.user?.school_id
  if (!schoolId || !mongoose.Types.ObjectId.isValid(schoolId)) {
    throw new AppError(422, 'Invalid school Id')
  }
  return new mongoose.Types.ObjectId(schoolId)
}

const parseObjectId = (value, field) => {
  if (!value || !mongoose.Types.ObjectId.isValid(value)) {
    throw new AppError(422, `${field} is required and must be a valid id`)
  }
  return new mongoose.Types.ObjectId(value)
}

const getPagination = (req) => {
  const page = Math.max(Number(req.query.page) || 1, 1)
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100)
  return { page, limit }
}

module.exports = {
  uploadBulkMarksFile: upload.single('file'),

  getTeacherExamList: asyncHandler(async (req, res) => {
    const schoolId = getSchoolId(req)
    const data = await examWorkflowService.getTeacherExamList({ schoolId })

    return response.success(res, {
      message: 'Teacher exams fetched successfully',
      results: data,
    })
  }),

  getTeacherClassesByExam: asyncHandler(async (req, res) => {
    const schoolId = getSchoolId(req)

    const data = await examWorkflowService.getTeacherClassesByExam({
      schoolId,
      teacherId: parseObjectId(req.user.id, 'teacher_id'),
      examId: parseObjectId(req.query.exam_id, 'exam_id'),
    })

    return response.success(res, {
      message: 'Teacher classes fetched successfully',
      results: data,
    })
  }),

  getTeacherSubjectsByClassExam: asyncHandler(async (req, res) => {
    const schoolId = getSchoolId(req)

    const data = await examWorkflowService.getTeacherSubjectsByClassExam({
      schoolId,
      teacherId: parseObjectId(req.user.id, 'teacher_id'),
      examId: parseObjectId(req.query.exam_id, 'exam_id'),
      classId: parseObjectId(req.query.class_id, 'class_id'),
    })

    return response.success(res, {
      message: 'Teacher subjects fetched successfully',
      results: data,
    })
  }),

  getTeacherStudentsForMarks: asyncHandler(async (req, res) => {
    const schoolId = getSchoolId(req)

    const data = await examWorkflowService.getTeacherStudentsForMarks({
      schoolId,
      teacherId: parseObjectId(req.user.id, 'teacher_id'),
      examId: parseObjectId(req.query.exam_id, 'exam_id'),
      classId: parseObjectId(req.query.class_id, 'class_id'),
      subjectId: parseObjectId(req.query.subject_id, 'subject_id'),
    })

    return response.success(res, {
      message: 'Students fetched successfully',
      results: data,
    })
  }),

  upsertTeacherMarks: asyncHandler(async (req, res) => {
    const schoolId = getSchoolId(req)
    const payload = Array.isArray(req.body) ? { marks: req.body } : req.body
    const marksPayload = Array.isArray(payload.marks) ? payload.marks : []
    const normalizedMarks = marksPayload.map((row) => ({
      student_id: row.student_id || row.studentId,
      marks: row.marks ?? row.marksObtained,
    }))

    const result = await examWorkflowService.upsertTeacherMarks({
      schoolId,
      teacherId: parseObjectId(req.user.id, 'teacher_id'),
      examId: parseObjectId(payload.exam_id || req.query.exam_id, 'exam_id'),
      classId: parseObjectId(payload.class_id || req.query.class_id, 'class_id'),
      subjectId: parseObjectId(payload.subject_id || req.query.subject_id, 'subject_id'),
      marks: normalizedMarks,
    })

    return response.success(res, {
      message: 'Marks saved successfully',
      results: result,
    })
  }),

  getTeacherMarksView: asyncHandler(async (req, res) => {
    const schoolId = getSchoolId(req)

    const result = await examWorkflowService.getTeacherMarksView({
      schoolId,
      teacherId: parseObjectId(req.user.id, 'teacher_id'),
      examId: parseObjectId(req.query.exam_id, 'exam_id'),
      classId: parseObjectId(req.query.class_id, 'class_id'),
      subjectId: parseObjectId(req.query.subject_id, 'subject_id'),
    })

    return response.success(res, {
      message: 'Marks fetched successfully',
      results: result,
    })
  }),

  downloadBulkTemplate: asyncHandler(async (req, res) => {
    const schoolId = getSchoolId(req)

    const result = await examWorkflowService.getTeacherStudentsForMarks({
      schoolId,
      teacherId: parseObjectId(req.user.id, 'teacher_id'),
      examId: parseObjectId(req.query.exam_id, 'exam_id'),
      classId: parseObjectId(req.query.class_id, 'class_id'),
      subjectId: parseObjectId(req.query.subject_id, 'subject_id'),
    })

    const csvHeader = 'student_id,roll_number,name,section,marks\n'
    const csvRows = result.students.map((student) => {
      const escapedName = `"${String(student.name || '').replace(/"/g, '""')}"`
      return [
        student.student_id,
        student.roll_number || '',
        escapedName,
        student.section?.name || '',
        '',
      ].join(',')
    })

    const csv = `${csvHeader}${csvRows.join('\n')}`

    res.setHeader('Content-Type', 'text/csv')
    res.setHeader('Content-Disposition', 'attachment; filename="marks-template.csv"')
    return res.status(200).send(csv)
  }),

  bulkUploadMarks: asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new AppError(422, 'CSV file is required')
    }

    const schoolId = getSchoolId(req)
    const parsedMarks = parseBulkCsv(req.file.buffer)

    const result = await examWorkflowService.upsertTeacherMarks({
      schoolId,
      teacherId: parseObjectId(req.user.id, 'teacher_id'),
      examId: parseObjectId(req.body.exam_id || req.query.exam_id, 'exam_id'),
      classId: parseObjectId(req.body.class_id || req.query.class_id, 'class_id'),
      subjectId: parseObjectId(req.body.subject_id || req.query.subject_id, 'subject_id'),
      marks: parsedMarks,
    })

    return response.success(res, {
      message: 'Bulk marks uploaded successfully',
      results: result,
    })
  }),

  getStudentOwnResults: asyncHandler(async (req, res) => {
    const schoolId = getSchoolId(req)

    const result = await examWorkflowService.getStudentOwnResults({
      schoolId,
      userId: parseObjectId(req.user.id, 'student_user_id'),
      examId: req.query.exam_id || null,
    })

    return response.success(res, {
      message: 'Student results fetched successfully',
      results: result,
    })
  }),

  downloadStudentResultPdf: asyncHandler(async (req, res) => {
    const schoolId = getSchoolId(req)

    const result = await examWorkflowService.getStudentOwnResults({
      schoolId,
      userId: parseObjectId(req.user.id, 'student_user_id'),
      examId: req.query.exam_id || null,
    })

    const targetExam = result.exams[0]
    if (!targetExam) {
      throw new AppError(404, 'No result_published exam results available')
    }

    const lines = [
      'Student Result Report',
      `Student: ${result.student.name}`,
      `Admission No: ${result.student.admission_number || '-'}`,
      `Class: ${result.student.class?.name || '-'} ${result.student.section?.name || ''}`,
      `Roll No: ${result.student.roll_number || '-'}`,
      `Exam: ${targetExam.exam_name}`,
      '',
      'Subject-wise Marks',
      ...targetExam.subjects.map(
        (subject) =>
          `${subject.subject_name || 'Subject'}: ${subject.marks_obtained ?? '-'} / ${subject.max_marks}`
      ),
      '',
      `Total: ${targetExam.total_obtained} / ${targetExam.total_max}`,
      `Percentage: ${targetExam.percentage}%`,
      `Grade: ${targetExam.grade || '-'}`,
      `Result: ${targetExam.result_status || '-'}`,
      `Generated At: ${new Date().toISOString()}`,
    ]

    const pdfBuffer = buildSinglePagePdf(lines)

    const isDownload = String(req.query.download || '').toLowerCase() === 'true'
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader(
      'Content-Disposition',
      `${isDownload ? 'attachment' : 'inline'}; filename="student-result.pdf"`
    )

    return res.status(200).send(pdfBuffer)
  }),

  getParentResults: asyncHandler(async (req, res) => {
    const schoolId = getSchoolId(req)

    const result = await examWorkflowService.getParentChildrenResults({
      schoolId,
      parentUserId: parseObjectId(req.user.id, 'parent_user_id'),
      childUserId: req.query.child_id || null,
      examId: req.query.exam_id || null,
    })

    return response.success(res, {
      message: 'Parent results fetched successfully',
      results: result,
    })
  }),

  getAdminExamResults: asyncHandler(async (req, res) => {
    const schoolId = getSchoolId(req)
    const { page, limit } = getPagination(req)

    const result = await examWorkflowService.getAdminExamResults({
      schoolId,
      classId: req.query.class_id || null,
      examId: req.query.exam_id || null,
      sectionId: req.query.section_id || null,
      page,
      limit,
    })

    return response.success(res, {
      message: 'Admin exam results fetched successfully',
      results: result.items,
      pagination: result.pagination,
    })
  }),
}
