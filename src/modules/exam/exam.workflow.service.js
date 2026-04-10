const mongoose = require('mongoose')
const { AppError } = require('../../utils/AppError')
const { Exam, ExamSubject } = require('./exam.model')
const ExamMarks = require('./marks.model')
const ExamResult = require('./result.model')
const ClassModel = require('../class/class.model')
const SectionModel = require('../class/section.model')
const SubjectModel = require('../class/subject.model')
const StudentDetails = require('../student/studentDetails.model')
const Enrollment = require('../student/enrollment.model')
const Timetable = require('../timetable/timetable.model')
const ClassSubject = require('../class/teacher.class.sub.model')
const Parent = require('../parent/parent.model')
const AcademicSession = require('../academic_session/academic_session.model')
const {
  EXAM_STATUS,
  normalizeExamStatus,
  RESULT_VISIBLE_STATUSES,
  canEditMarks,
} = require('./examStatus.helper')

const toObjectId = (id, field = 'id') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(422, `Invalid ${field}`)
  }
  return new mongoose.Types.ObjectId(id)
}

const normalizeId = (value) => String(value)

const getActiveAcademicSessionId = async (schoolId) => {
  const activeSession = await AcademicSession.findOne({
    schoolId,
    status: 'active',
  })
    .select('_id')
    .lean()

  return activeSession?._id || null
}

const getTeacherTeachingScopes = async ({
  schoolId,
  teacherId,
  classId = null,
  subjectId = null,
}) => {
  const match = {
    schoolId,
  }

  if (classId) {
    match.classId = classId
  }

  const timetablePipeline = [
    {
      $match: match,
    },
    {
      $unwind: '$entries',
    },
    {
      $match: {
        'entries.teacherId': teacherId,
      },
    },
    {
      $project: {
        _id: 0,
        classId: 1,
        sectionId: 1,
        subjectId: '$entries.subjectId',
      },
    },
  ]

  if (subjectId) {
    timetablePipeline.splice(2, 0, {
      $match: {
        'entries.subjectId': subjectId,
      },
    })
  }

  const activeSessionId = await getActiveAcademicSessionId(schoolId)

  const classSubjectFilter = {
    schoolId,
    teacherId,
  }

  if (classId) {
    classSubjectFilter.classId = classId
  }

  if (subjectId) {
    classSubjectFilter.subjectId = subjectId
  }

  if (activeSessionId) {
    classSubjectFilter.academicSessionId = activeSessionId
  }

  const [timetableRows, classSubjectRows] = await Promise.all([
    Timetable.aggregate(timetablePipeline),
    ClassSubject.find(classSubjectFilter).select('classId sectionId subjectId').lean(),
  ])

  const uniqueMap = new Map()

  for (const row of [...timetableRows, ...classSubjectRows]) {
    if (!row.classId || !row.sectionId || !row.subjectId) continue
    const key = `${normalizeId(row.classId)}|${normalizeId(row.sectionId)}|${normalizeId(row.subjectId)}`

    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, {
        classId: normalizeId(row.classId),
        sectionId: normalizeId(row.sectionId),
        subjectId: normalizeId(row.subjectId),
      })
    }
  }

  const scopes = [...uniqueMap.values()]
  const classIds = [...new Set(scopes.map((row) => row.classId))]

  const classSubjectSections = new Map()
  for (const scope of scopes) {
    const key = `${scope.classId}|${scope.subjectId}`
    if (!classSubjectSections.has(key)) {
      classSubjectSections.set(key, new Set())
    }
    classSubjectSections.get(key).add(scope.sectionId)
  }

  return {
    scopes,
    classIds,
    classSubjectSections,
  }
}

const ensureExamInSchool = async (examId, schoolId) => {
  const exam = await Exam.findOne({
    _id: examId,
    schoolId,
    isDeleted: false,
  })
    .populate('classId', 'name')
    .lean()

  if (!exam) {
    throw new AppError(404, 'Exam not found')
  }

  return exam
}

const ensureTeacherExamSubjectAccess = async ({
  schoolId,
  teacherId,
  examId,
  classId,
  subjectId,
}) => {
  const exam = await ensureExamInSchool(examId, schoolId)

  if (normalizeId(exam.classId._id || exam.classId) !== normalizeId(classId)) {
    throw new AppError(422, 'class_id does not belong to the selected exam')
  }

  const examSubject = await ExamSubject.findOne({
    schoolId,
    examId,
    subjectId,
  }).lean()

  if (!examSubject) {
    throw new AppError(422, 'Selected subject is not part of the exam')
  }

  const teacherScopes = await getTeacherTeachingScopes({
    schoolId,
    teacherId,
    classId,
    subjectId,
  })

  const scopeKey = `${normalizeId(classId)}|${normalizeId(subjectId)}`
  const allowedSectionSet = teacherScopes.classSubjectSections.get(scopeKey)

  if (!allowedSectionSet || allowedSectionSet.size === 0) {
    throw new AppError(403, 'You are not authorized for this class/subject in the selected exam')
  }

  return {
    exam,
    examSubject,
    teacherScopes,
    allowedSectionIds: [...allowedSectionSet],
  }
}

const resolveStudentsForTeacherScope = async ({ schoolId, classId, allowedSectionIds }) => {
  const enrollments = await Enrollment.find({
    schoolId,
    classId,
    sectionId: { $in: allowedSectionIds },
    result: 'active',
  })
    .select('studentId sectionId rollNumber')
    .lean()

  if (enrollments.length === 0) {
    return []
  }

  const enrollmentStudentIds = [...new Set(enrollments.map((row) => normalizeId(row.studentId)))]

  const studentDocs = await StudentDetails.find({
    schoolId,
    $or: [{ _id: { $in: enrollmentStudentIds } }, { userId: { $in: enrollmentStudentIds } }],
  })
    .select('_id userId firstName lastName admissionNumber')
    .lean()

  const byUserId = new Map(studentDocs.map((doc) => [normalizeId(doc.userId), doc]))
  const byStudentDetailId = new Map(studentDocs.map((doc) => [normalizeId(doc._id), doc]))

  const sectionIds = [...new Set(enrollments.map((row) => normalizeId(row.sectionId)))]
  const sectionDocs = await SectionModel.find({ _id: { $in: sectionIds }, schoolId })
    .select('_id name')
    .lean()
  const sectionMap = new Map(sectionDocs.map((doc) => [normalizeId(doc._id), doc]))

  const rows = []
  const seen = new Set()

  for (const enrollment of enrollments) {
    const student =
      byUserId.get(normalizeId(enrollment.studentId)) ||
      byStudentDetailId.get(normalizeId(enrollment.studentId))

    if (!student) continue

    const key = `${normalizeId(student._id)}|${normalizeId(enrollment.sectionId)}`
    if (seen.has(key)) continue
    seen.add(key)

    rows.push({
      student_id: student._id,
      student_user_id: student.userId,
      roll_number: enrollment.rollNumber || null,
      name: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
      first_name: student.firstName,
      last_name: student.lastName,
      admission_number: student.admissionNumber || null,
      section: {
        id: enrollment.sectionId,
        name: sectionMap.get(normalizeId(enrollment.sectionId))?.name || null,
      },
    })
  }

  rows.sort((a, b) => {
    const rollA = a.roll_number || ''
    const rollB = b.roll_number || ''

    if (rollA && rollB) {
      const numA = Number(rollA)
      const numB = Number(rollB)
      if (!Number.isNaN(numA) && !Number.isNaN(numB)) {
        return numA - numB
      }
      return String(rollA).localeCompare(String(rollB))
    }

    if (rollA) return -1
    if (rollB) return 1

    return a.name.localeCompare(b.name)
  })

  return rows
}

const formatExamResultBundle = ({
  student,
  enrollment,
  examRows,
  classMap,
  sectionMap,
  subjectMap,
}) => {
  return {
    student: {
      id: student._id,
      user_id: student.userId,
      admission_number: student.admissionNumber,
      first_name: student.firstName,
      last_name: student.lastName,
      name: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
      class: enrollment
        ? {
            id: enrollment.classId,
            name: classMap.get(normalizeId(enrollment.classId))?.name || null,
          }
        : null,
      section: enrollment
        ? {
            id: enrollment.sectionId,
            name: sectionMap.get(normalizeId(enrollment.sectionId))?.name || null,
          }
        : null,
      roll_number: enrollment?.rollNumber || null,
    },
    exams: examRows.map((row) => ({
      exam_id: row.examId,
      exam_name: row.examName,
      exam_status: row.examStatus,
      start_date: row.startDate,
      end_date: row.endDate,
      subjects: row.subjects.map((subjectRow) => ({
        subject_id: subjectRow.subjectId,
        subject_name: subjectMap.get(normalizeId(subjectRow.subjectId))?.name || null,
        marks_obtained: subjectRow.marksObtained,
        max_marks: subjectRow.maxMarks,
        pass_marks: subjectRow.passMarks,
        is_passed: subjectRow.isPassed,
      })),
      total_obtained: row.totalObtained,
      total_max: row.totalMax,
      percentage: row.percentage,
      grade: row.grade,
      result_status: row.resultStatus,
    })),
  }
}

const getStudentResultDataByStudentDetail = async ({ schoolId, studentDetail, examId = null }) => {
  const enrollment = await Enrollment.findOne({
    schoolId,
    result: 'active',
    studentId: { $in: [studentDetail._id, studentDetail.userId] },
  })
    .select('classId sectionId rollNumber')
    .sort({ createdAt: -1 })
    .lean()

  if (!enrollment) {
    throw new AppError(404, 'Active enrollment not found for student')
  }

  const examFilter = {
    schoolId,
    classId: enrollment.classId,
    isDeleted: false,
    status: { $in: [...RESULT_VISIBLE_STATUSES, EXAM_STATUS.LEGACY_PUBLISHED] },
  }

  if (examId) {
    examFilter._id = examId
  }

  const exams = await Exam.find(examFilter)
    .select('_id name status startDate endDate classId')
    .sort({ startDate: -1, createdAt: -1 })
    .lean()

  if (exams.length === 0) {
    return {
      enrollment,
      examRows: [],
      classIds: [normalizeId(enrollment.classId)],
      sectionIds: [normalizeId(enrollment.sectionId)],
      subjectIds: [],
    }
  }

  const examIds = exams.map((exam) => exam._id)

  const [examSubjects, marksRows, resultRows] = await Promise.all([
    ExamSubject.find({ schoolId, examId: { $in: examIds } })
      .select('examId subjectId maxMarks passMarks')
      .lean(),
    ExamMarks.find({
      schoolId,
      examId: { $in: examIds },
      studentId: { $in: [studentDetail._id, studentDetail.userId] },
    })
      .select('examId subjectId marksObtained')
      .lean(),
    ExamResult.find({
      schoolId,
      examId: { $in: examIds },
      studentId: studentDetail._id,
    })
      .select('examId totalMarks percentage grade resultStatus')
      .lean(),
  ])

  const resultMap = new Map(resultRows.map((row) => [normalizeId(row.examId), row]))

  const markMap = new Map()
  for (const markRow of marksRows) {
    const key = `${normalizeId(markRow.examId)}|${normalizeId(markRow.subjectId)}`
    markMap.set(key, markRow)
  }

  const examSubjectMap = new Map()
  for (const subjectRow of examSubjects) {
    const key = normalizeId(subjectRow.examId)
    if (!examSubjectMap.has(key)) {
      examSubjectMap.set(key, [])
    }
    examSubjectMap.get(key).push(subjectRow)
  }

  const subjectIds = [...new Set(examSubjects.map((row) => normalizeId(row.subjectId)))]

  const examRows = exams.map((exam) => {
    const subjectRows = examSubjectMap.get(normalizeId(exam._id)) || []

    let totalObtained = 0
    let totalMax = 0

    const subjects = subjectRows.map((subjectRule) => {
      const markKey = `${normalizeId(exam._id)}|${normalizeId(subjectRule.subjectId)}`
      const marksDoc = markMap.get(markKey)
      const marksObtained = marksDoc ? Number(marksDoc.marksObtained) : null
      const maxMarks = Number(subjectRule.maxMarks)
      const passMarks = Number(subjectRule.passMarks)

      totalMax += maxMarks
      if (marksObtained !== null) {
        totalObtained += marksObtained
      }

      return {
        subjectId: subjectRule.subjectId,
        marksObtained,
        maxMarks,
        passMarks,
        isPassed: marksObtained !== null ? marksObtained >= passMarks : null,
      }
    })

    const resultDoc = resultMap.get(normalizeId(exam._id))
    const computedPercentage =
      totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0

    return {
      examId: exam._id,
      examName: exam.name,
      examStatus: normalizeExamStatus(exam.status),
      startDate: exam.startDate,
      endDate: exam.endDate,
      subjects,
      totalObtained: resultDoc ? resultDoc.totalMarks : totalObtained,
      totalMax,
      percentage: resultDoc ? resultDoc.percentage : computedPercentage,
      grade: resultDoc?.grade || null,
      resultStatus: resultDoc?.resultStatus || null,
    }
  })

  return {
    enrollment,
    examRows,
    classIds: [normalizeId(enrollment.classId)],
    sectionIds: [normalizeId(enrollment.sectionId)],
    subjectIds,
  }
}

const getClassAndSectionMaps = async ({ schoolId, classIds = [], sectionIds = [] }) => {
  const [classes, sections] = await Promise.all([
    classIds.length
      ? ClassModel.find({ schoolId, _id: { $in: classIds } })
          .select('_id name')
          .lean()
      : [],
    sectionIds.length
      ? SectionModel.find({ schoolId, _id: { $in: sectionIds } })
          .select('_id name')
          .lean()
      : [],
  ])

  return {
    classMap: new Map(classes.map((row) => [normalizeId(row._id), row])),
    sectionMap: new Map(sections.map((row) => [normalizeId(row._id), row])),
  }
}

module.exports = {
  getTeacherExamList: async ({ schoolId }) => {
    const exams = await Exam.find({
      schoolId,
      isDeleted: false,
    })
      .select('_id name classId startDate endDate status')
      .populate('classId', 'name')
      .sort({ startDate: -1, createdAt: -1 })
      .lean()

    return exams.map((exam) => ({
      exam_id: exam._id,
      exam_name: exam.name,
      exam_status: normalizeExamStatus(exam.status),
      class: exam.classId
        ? {
            id: exam.classId._id,
            name: exam.classId.name,
          }
        : null,
      start_date: exam.startDate,
      end_date: exam.endDate,
    }))
  },

  getTeacherClassesByExam: async ({ schoolId, teacherId, examId }) => {
    const exam = await ensureExamInSchool(examId, schoolId)

    const examSubjects = await ExamSubject.find({
      schoolId,
      examId,
    })
      .select('subjectId')
      .lean()

    const examSubjectSet = new Set(examSubjects.map((row) => normalizeId(row.subjectId)))

    const teacherScopes = await getTeacherTeachingScopes({
      schoolId,
      teacherId,
      classId: toObjectId(exam.classId._id || exam.classId, 'class_id'),
    })

    const matchesExam = teacherScopes.scopes.some(
      (scope) => examSubjectSet.size === 0 || examSubjectSet.has(scope.subjectId)
    )

    if (!matchesExam) {
      return []
    }

    const classDoc = await ClassModel.findOne({
      _id: exam.classId._id || exam.classId,
      schoolId,
    })
      .select('_id name')
      .lean()

    if (!classDoc) {
      return []
    }

    return [
      {
        class_id: classDoc._id,
        class_name: classDoc.name,
      },
    ]
  },

  getTeacherSubjectsByClassExam: async ({ schoolId, teacherId, examId, classId }) => {
    const exam = await ensureExamInSchool(examId, schoolId)

    if (normalizeId(exam.classId._id || exam.classId) !== normalizeId(classId)) {
      throw new AppError(422, 'class_id does not belong to the selected exam')
    }

    const [teacherScopes, examSubjects] = await Promise.all([
      getTeacherTeachingScopes({ schoolId, teacherId, classId }),
      ExamSubject.find({ schoolId, examId }).select('subjectId maxMarks passMarks').lean(),
    ])

    const scopeSubjectSet = new Set(teacherScopes.scopes.map((scope) => scope.subjectId))

    const allowedExamSubjects = examSubjects.filter((row) =>
      scopeSubjectSet.has(normalizeId(row.subjectId))
    )

    const subjectIds = [...new Set(allowedExamSubjects.map((row) => normalizeId(row.subjectId)))]

    if (subjectIds.length === 0) {
      return []
    }

    const subjectDocs = await SubjectModel.find({
      schoolId,
      _id: { $in: subjectIds },
      status: 'active',
    })
      .select('_id name')
      .lean()

    const ruleMap = new Map(allowedExamSubjects.map((row) => [normalizeId(row.subjectId), row]))

    return subjectDocs.map((subjectDoc) => {
      const rule = ruleMap.get(normalizeId(subjectDoc._id))
      return {
        subject_id: subjectDoc._id,
        subject_name: subjectDoc.name,
        max_marks: Number(rule?.maxMarks || 0),
        pass_marks: Number(rule?.passMarks || 0),
      }
    })
  },

  getTeacherStudentsForMarks: async ({ schoolId, teacherId, examId, classId, subjectId }) => {
    const { exam, allowedSectionIds } = await ensureTeacherExamSubjectAccess({
      schoolId,
      teacherId,
      examId,
      classId,
      subjectId,
    })

    const students = await resolveStudentsForTeacherScope({
      schoolId,
      classId,
      allowedSectionIds,
    })

    return {
      exam: {
        id: exam._id,
        name: exam.name,
      },
      class: {
        id: exam.classId._id || exam.classId,
        name: exam.classId.name || null,
      },
      students,
    }
  },

  upsertTeacherMarks: async ({ schoolId, teacherId, examId, classId, subjectId, marks }) => {
    const { exam, examSubject, allowedSectionIds } = await ensureTeacherExamSubjectAccess({
      schoolId,
      teacherId,
      examId,
      classId,
      subjectId,
    })

    const examStatus = normalizeExamStatus(exam.status)
    if (!canEditMarks(examStatus)) {
      if (examStatus === EXAM_STATUS.RESULT_PUBLISHED) {
        throw new AppError(422, 'Marks are locked')
      }
      if (examStatus === EXAM_STATUS.SCHEDULED) {
        throw new AppError(422, 'Marks entry is allowed only when exam is completed')
      }
      throw new AppError(422, 'Marks entry is not allowed for draft exam')
    }

    if (!Array.isArray(marks) || marks.length === 0) {
      throw new AppError(422, 'marks array is required')
    }

    const students = await resolveStudentsForTeacherScope({
      schoolId,
      classId,
      allowedSectionIds,
    })

    const allowedStudentDetailIds = new Set(students.map((row) => normalizeId(row.student_id)))

    const rawStudentIds = marks.map((row) => row.student_id || row.studentId).filter(Boolean)

    if (rawStudentIds.length !== marks.length) {
      throw new AppError(422, 'Each marks row must include student_id')
    }

    const objectIds = rawStudentIds.map((id) => toObjectId(id, 'student_id'))

    const studentDocs = await StudentDetails.find({
      schoolId,
      $or: [{ _id: { $in: objectIds } }, { userId: { $in: objectIds } }],
    })
      .select('_id userId')
      .lean()

    const resolveMap = new Map()
    for (const studentDoc of studentDocs) {
      resolveMap.set(normalizeId(studentDoc._id), normalizeId(studentDoc._id))
      resolveMap.set(normalizeId(studentDoc.userId), normalizeId(studentDoc._id))
    }

    const operations = []

    for (const row of marks) {
      const incomingStudentId = row.student_id || row.studentId
      const resolvedStudentDetailId = resolveMap.get(normalizeId(incomingStudentId))

      if (!resolvedStudentDetailId) {
        throw new AppError(422, `Student ${incomingStudentId} not found in this school`)
      }

      if (!allowedStudentDetailIds.has(resolvedStudentDetailId)) {
        throw new AppError(403, `Unauthorized marks access for student ${incomingStudentId}`)
      }

      const marksValue = Number(row.marks)
      if (!Number.isFinite(marksValue)) {
        throw new AppError(422, `Invalid marks for student ${incomingStudentId}`)
      }

      if (marksValue < 0 || marksValue > Number(examSubject.maxMarks)) {
        throw new AppError(
          422,
          `Marks for student ${incomingStudentId} must be between 0 and ${examSubject.maxMarks}`
        )
      }

      operations.push({
        updateOne: {
          filter: {
            schoolId,
            examId,
            subjectId,
            studentId: toObjectId(resolvedStudentDetailId, 'student_id'),
          },
          update: {
            $set: {
              marksObtained: marksValue,
              teacherId,
            },
            $setOnInsert: {
              schoolId,
              examId,
              subjectId,
              studentId: toObjectId(resolvedStudentDetailId, 'student_id'),
            },
          },
          upsert: true,
        },
      })
    }

    const bulkResult = await ExamMarks.bulkWrite(operations, { ordered: false })

    return {
      matched_count: bulkResult.matchedCount || 0,
      modified_count: bulkResult.modifiedCount || 0,
      upserted_count: bulkResult.upsertedCount || 0,
      processed_count: operations.length,
    }
  },

  getTeacherMarksView: async ({ schoolId, teacherId, examId, classId, subjectId }) => {
    const studentContext = await module.exports.getTeacherStudentsForMarks({
      schoolId,
      teacherId,
      examId,
      classId,
      subjectId,
    })
    const subjectDoc = await SubjectModel.findOne({ _id: subjectId, schoolId })
      .select('_id name')
      .lean()

    const markDocs = await ExamMarks.find({
      schoolId,
      examId,
      subjectId,
      studentId: { $in: studentContext.students.map((row) => row.student_id) },
    })
      .select('studentId marksObtained updatedAt')
      .lean()

    const markMap = new Map(markDocs.map((row) => [normalizeId(row.studentId), row]))

    return {
      exam: studentContext.exam,
      class: studentContext.class,
      subject: subjectDoc
        ? {
            id: subjectDoc._id,
            name: subjectDoc.name,
          }
        : { id: subjectId, name: null },
      students: studentContext.students.map((student) => {
        const mark = markMap.get(normalizeId(student.student_id))
        return {
          ...student,
          marks: mark ? mark.marksObtained : null,
          marked_at: mark ? mark.updatedAt : null,
        }
      }),
    }
  },

  getStudentOwnResults: async ({ schoolId, userId, examId = null }) => {
    const studentDetail = await StudentDetails.findOne({
      schoolId,
      userId,
    })
      .select('_id userId firstName lastName admissionNumber')
      .lean()

    if (!studentDetail) {
      throw new AppError(404, 'Student profile not found')
    }

    const examObjectId = examId ? toObjectId(examId, 'exam_id') : null

    const resultData = await getStudentResultDataByStudentDetail({
      schoolId,
      studentDetail,
      examId: examObjectId,
    })

    const subjectDocs = resultData.subjectIds.length
      ? await SubjectModel.find({ schoolId, _id: { $in: resultData.subjectIds } })
          .select('_id name')
          .lean()
      : []

    const { classMap, sectionMap } = await getClassAndSectionMaps({
      schoolId,
      classIds: resultData.classIds,
      sectionIds: resultData.sectionIds,
    })

    return formatExamResultBundle({
      student: studentDetail,
      enrollment: resultData.enrollment,
      examRows: resultData.examRows,
      classMap,
      sectionMap,
      subjectMap: new Map(subjectDocs.map((row) => [normalizeId(row._id), row])),
    })
  },

  getParentChildrenResults: async ({
    schoolId,
    parentUserId,
    childUserId = null,
    examId = null,
  }) => {
    const parent = await Parent.findOne({
      schoolId,
      userId: parentUserId,
      isActive: true,
    })
      .select('_id children')
      .lean()

    if (!parent) {
      throw new AppError(404, 'Parent profile not found')
    }

    const childUserIds = parent.children.map((child) => normalizeId(child.studentId))

    if (childUserIds.length === 0) {
      return {
        children: [],
      }
    }

    if (childUserId && !childUserIds.includes(normalizeId(childUserId))) {
      throw new AppError(403, 'You are not authorized to access this child result')
    }

    const targetChildUserIds = childUserId ? [normalizeId(childUserId)] : childUserIds

    const studentDetails = await StudentDetails.find({
      schoolId,
      userId: { $in: targetChildUserIds },
    })
      .select('_id userId firstName lastName admissionNumber')
      .lean()

    const examObjectId = examId ? toObjectId(examId, 'exam_id') : null

    const children = []
    for (const studentDetail of studentDetails) {
      const resultData = await getStudentResultDataByStudentDetail({
        schoolId,
        studentDetail,
        examId: examObjectId,
      })

      const subjectDocs = resultData.subjectIds.length
        ? await SubjectModel.find({ schoolId, _id: { $in: resultData.subjectIds } })
            .select('_id name')
            .lean()
        : []

      const { classMap, sectionMap } = await getClassAndSectionMaps({
        schoolId,
        classIds: resultData.classIds,
        sectionIds: resultData.sectionIds,
      })

      children.push(
        formatExamResultBundle({
          student: studentDetail,
          enrollment: resultData.enrollment,
          examRows: resultData.examRows,
          classMap,
          sectionMap,
          subjectMap: new Map(subjectDocs.map((row) => [normalizeId(row._id), row])),
        })
      )
    }

    return {
      parent_id: parent._id,
      children,
    }
  },

  getAdminExamResults: async ({
    schoolId,
    classId = null,
    examId = null,
    sectionId = null,
    page = 1,
    limit = 20,
  }) => {
    const examFilter = {
      schoolId,
      isDeleted: false,
    }

    if (examId) {
      examFilter._id = examId
    }

    if (classId) {
      examFilter.classId = classId
    }

    const exams = await Exam.find(examFilter)
      .select('_id name status classId startDate endDate')
      .lean()

    if (exams.length === 0) {
      return {
        items: [],
        pagination: {
          page,
          limit,
          totalItems: 0,
          totalPages: 0,
        },
      }
    }

    const examIds = exams.map((row) => row._id)
    const classIdsFromExam = [...new Set(exams.map((row) => normalizeId(row.classId)))]

    const enrollmentFilter = {
      schoolId,
      result: 'active',
      classId: { $in: classIdsFromExam },
    }

    if (classId) {
      enrollmentFilter.classId = classId
    }

    if (sectionId) {
      enrollmentFilter.sectionId = sectionId
    }

    const enrollments = await Enrollment.find(enrollmentFilter)
      .select('studentId classId sectionId rollNumber')
      .lean()

    if (enrollments.length === 0) {
      return {
        items: [],
        pagination: {
          page,
          limit,
          totalItems: 0,
          totalPages: 0,
        },
      }
    }

    const enrollmentStudentIds = [...new Set(enrollments.map((row) => normalizeId(row.studentId)))]

    const studentDetails = await StudentDetails.find({
      schoolId,
      $or: [{ _id: { $in: enrollmentStudentIds } }, { userId: { $in: enrollmentStudentIds } }],
    })
      .select('_id userId firstName lastName admissionNumber')
      .lean()

    const byUserId = new Map(studentDetails.map((row) => [normalizeId(row.userId), row]))
    const byStudentDetailId = new Map(studentDetails.map((row) => [normalizeId(row._id), row]))

    const enrollmentByStudentDetail = new Map()
    for (const enrollment of enrollments) {
      const student =
        byUserId.get(normalizeId(enrollment.studentId)) ||
        byStudentDetailId.get(normalizeId(enrollment.studentId))

      if (!student) continue
      enrollmentByStudentDetail.set(normalizeId(student._id), enrollment)
    }

    const studentDetailIds = [...enrollmentByStudentDetail.keys()]

    const [marksRows, examSubjects, classes, sections, subjects, resultRows] = await Promise.all([
      ExamMarks.find({
        schoolId,
        examId: { $in: examIds },
        studentId: { $in: studentDetailIds },
      })
        .select('examId subjectId studentId marksObtained')
        .lean(),
      ExamSubject.find({
        schoolId,
        examId: { $in: examIds },
      })
        .select('examId subjectId maxMarks passMarks')
        .lean(),
      ClassModel.find({ schoolId, _id: { $in: classIdsFromExam } })
        .select('_id name')
        .lean(),
      SectionModel.find({ schoolId }).select('_id name').lean(),
      SubjectModel.find({ schoolId }).select('_id name').lean(),
      ExamResult.find({ schoolId, examId: { $in: examIds }, studentId: { $in: studentDetailIds } })
        .select('examId studentId totalMarks percentage grade resultStatus')
        .lean(),
    ])

    const classMap = new Map(classes.map((row) => [normalizeId(row._id), row]))
    const sectionMap = new Map(sections.map((row) => [normalizeId(row._id), row]))
    const subjectMap = new Map(subjects.map((row) => [normalizeId(row._id), row]))
    const examSubjectMap = new Map()
    for (const row of examSubjects) {
      const key = normalizeId(row.examId)
      if (!examSubjectMap.has(key)) examSubjectMap.set(key, [])
      examSubjectMap.get(key).push(row)
    }

    const marksMap = new Map()
    for (const mark of marksRows) {
      const key = `${normalizeId(mark.examId)}|${normalizeId(mark.studentId)}|${normalizeId(mark.subjectId)}`
      marksMap.set(key, mark)
    }

    const resultMap = new Map(
      resultRows.map((row) => [`${normalizeId(row.examId)}|${normalizeId(row.studentId)}`, row])
    )

    const items = []

    for (const studentDetailId of studentDetailIds) {
      const student = byStudentDetailId.get(studentDetailId)
      if (!student) continue

      const enrollment = enrollmentByStudentDetail.get(studentDetailId)
      if (!enrollment) continue

      for (const exam of exams) {
        if (normalizeId(exam.classId) !== normalizeId(enrollment.classId)) {
          continue
        }

        const subjectRules = examSubjectMap.get(normalizeId(exam._id)) || []
        const subjectsForResult = []

        let totalObtained = 0
        let totalMax = 0

        for (const subjectRule of subjectRules) {
          const mapKey = `${normalizeId(exam._id)}|${studentDetailId}|${normalizeId(subjectRule.subjectId)}`
          const markDoc = marksMap.get(mapKey)
          const marksObtained = markDoc ? Number(markDoc.marksObtained) : null
          const maxMarks = Number(subjectRule.maxMarks)
          const passMarks = Number(subjectRule.passMarks)

          totalMax += maxMarks
          if (marksObtained !== null) totalObtained += marksObtained

          subjectsForResult.push({
            subject_id: subjectRule.subjectId,
            subject_name: subjectMap.get(normalizeId(subjectRule.subjectId))?.name || null,
            marks_obtained: marksObtained,
            max_marks: maxMarks,
            pass_marks: passMarks,
            is_passed: marksObtained !== null ? marksObtained >= passMarks : null,
          })
        }

        const resultDoc = resultMap.get(`${normalizeId(exam._id)}|${studentDetailId}`)

        items.push({
          exam: {
            id: exam._id,
            name: exam.name,
            status: normalizeExamStatus(exam.status),
            start_date: exam.startDate,
            end_date: exam.endDate,
          },
          class: {
            id: enrollment.classId,
            name: classMap.get(normalizeId(enrollment.classId))?.name || null,
          },
          section: {
            id: enrollment.sectionId,
            name: sectionMap.get(normalizeId(enrollment.sectionId))?.name || null,
          },
          student: {
            id: student._id,
            user_id: student.userId,
            admission_number: student.admissionNumber,
            name: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
            roll_number: enrollment.rollNumber || null,
          },
          subjects: subjectsForResult,
          total_obtained: resultDoc ? resultDoc.totalMarks : totalObtained,
          total_max: totalMax,
          percentage:
            resultDoc?.percentage ||
            (totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0),
          grade: resultDoc?.grade || null,
          result_status: resultDoc?.resultStatus || null,
        })
      }
    }

    const totalItems = items.length
    const start = (page - 1) * limit
    const paginatedItems = items.slice(start, start + limit)

    return {
      items: paginatedItems,
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.ceil(totalItems / limit) || 1,
      },
    }
  },
}
