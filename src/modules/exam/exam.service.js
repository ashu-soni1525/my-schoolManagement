const mongoose = require('mongoose')
const { AppError } = require('../../utils/AppError')
const { Exam, ExamSubject } = require('./exam.model')
const ExamMarks = require('./marks.model')
const ExamResult = require('./result.model')
const ClassModel = require('../class/class.model')
const SubjectModel = require('../class/subject.model')
const StudentDetails = require('../student/studentDetails.model')
const Enrollment = require('../student/enrollment.model')
const {
  EXAM_STATUS,
  normalizeExamStatus,
  assertValidExamStatusTransition,
  canEditMarks,
} = require('./examStatus.helper')

const toObjectId = (id) => new mongoose.Types.ObjectId(id)
const withNormalizedExamStatus = (exam) => {
  if (!exam) return exam
  return {
    ...exam,
    status: normalizeExamStatus(exam.status),
  }
}

const ensureExam = async (examId, schoolId, includeDeleted = false) => {
  const filter = {
    _id: toObjectId(examId),
    schoolId: toObjectId(schoolId),
  }

  if (!includeDeleted) {
    filter.isDeleted = false
  }

  const exam = await Exam.findOne(filter)

  if (!exam) {
    throw new AppError(404, 'Exam not found')
  }

  return exam
}

const getGradeByPercentage = (percentage) => {
  if (percentage >= 90) return 'A+'
  if (percentage >= 80) return 'A'
  if (percentage >= 70) return 'B+'
  if (percentage >= 60) return 'B'
  if (percentage >= 50) return 'C'
  if (percentage >= 40) return 'D'
  return 'F'
}

module.exports = {
  createExam: async (payload, schoolId, createdBy) => {
    const { name, classId, startDate, endDate, status } = payload
    if (status && normalizeExamStatus(status) !== EXAM_STATUS.DRAFT) {
      throw new AppError(422, 'New exams must start in draft status')
    }

    const classExists = await ClassModel.findOne({
      _id: toObjectId(classId),
      schoolId: toObjectId(schoolId),
    }).lean()

    if (!classExists) {
      throw new AppError(404, 'Class not found for this school')
    }

    const exam = await Exam.create({
      name,
      schoolId: toObjectId(schoolId),
      classId: toObjectId(classId),
      startDate,
      endDate,
      status: EXAM_STATUS.DRAFT,
      createdBy: toObjectId(createdBy),
    })

    return exam
  },

  listExams: async (schoolId, query) => {
    const page = Math.max(Number(query.page) || 1, 1)
    const limit = Math.min(Math.max(Number(query.limit) || 10, 1), 100)
    const skip = (page - 1) * limit

    const filter = {
      schoolId: toObjectId(schoolId),
      isDeleted: false,
    }

    if (query.status) {
      const normalizedQueryStatus = normalizeExamStatus(query.status)
      if (normalizedQueryStatus === EXAM_STATUS.RESULT_PUBLISHED) {
        filter.status = { $in: [EXAM_STATUS.RESULT_PUBLISHED, EXAM_STATUS.LEGACY_PUBLISHED] }
      } else {
        filter.status = normalizedQueryStatus
      }
    }

    if (query.classId && mongoose.Types.ObjectId.isValid(query.classId)) {
      filter.classId = toObjectId(query.classId)
    }

    if (query.startDate || query.endDate) {
      filter.startDate = {}
      if (query.startDate) {
        filter.startDate.$gte = new Date(query.startDate)
      }
      if (query.endDate) {
        filter.startDate.$lte = new Date(query.endDate)
      }
    }

    const [items, total] = await Promise.all([
      Exam.find(filter)
        .populate('classId', 'name')
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Exam.countDocuments(filter),
    ])

    return {
      items: items.map(withNormalizedExamStatus),
      pagination: {
        page,
        limit,
        totalItems: total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    }
  },

  getExamById: async (examId, schoolId) => {
    const exam = await Exam.findOne({
      _id: toObjectId(examId),
      schoolId: toObjectId(schoolId),
      isDeleted: false,
    })
      .populate('classId', 'name')
      .populate('createdBy', 'name email')
      .lean()

    if (!exam) {
      throw new AppError(404, 'Exam not found')
    }

    return withNormalizedExamStatus(exam)
  },

  updateExam: async (examId, payload, schoolId) => {
    const exam = await ensureExam(examId, schoolId)
    const currentStatus = normalizeExamStatus(exam.status)
    const requestedStatus = payload.status || null

    if (currentStatus !== EXAM_STATUS.DRAFT && requestedStatus === null) {
      throw new AppError(422, 'Only draft exam can be updated')
    }

    if (payload.classId) {
      const classExists = await ClassModel.findOne({
        _id: toObjectId(payload.classId),
        schoolId: toObjectId(schoolId),
      }).lean()

      if (!classExists) {
        throw new AppError(404, 'Class not found for this school')
      }
    }

    const effectiveStartDate = payload.startDate
      ? new Date(payload.startDate)
      : new Date(exam.startDate)
    const effectiveEndDate = payload.endDate ? new Date(payload.endDate) : new Date(exam.endDate)

    if (effectiveEndDate < effectiveStartDate) {
      throw new AppError(422, 'endDate must be greater than or equal to startDate')
    }

    if (requestedStatus) {
      payload.status = assertValidExamStatusTransition({
        fromStatus: currentStatus,
        toStatus: requestedStatus,
      })
    }

    const updated = await Exam.findOneAndUpdate(
      {
        _id: exam._id,
        schoolId: toObjectId(schoolId),
        isDeleted: false,
      },
      {
        $set: {
          ...(payload.name !== undefined ? { name: payload.name } : {}),
          ...(payload.classId ? { classId: toObjectId(payload.classId) } : {}),
          ...(payload.startDate ? { startDate: payload.startDate } : {}),
          ...(payload.endDate ? { endDate: payload.endDate } : {}),
          ...(payload.status ? { status: payload.status } : {}),
        },
      },
      { new: true }
    )

    return withNormalizedExamStatus(updated?.toObject ? updated.toObject() : updated)
  },

  deleteExam: async (examId, schoolId) => {
    const exam = await ensureExam(examId, schoolId)

    await Exam.updateOne(
      { _id: exam._id, schoolId: toObjectId(schoolId), isDeleted: false },
      { $set: { isDeleted: true, deletedAt: new Date() } }
    )

    return { deleted: true }
  },

  addSubjectsToExam: async (examId, payload, schoolId) => {
    const exam = await ensureExam(examId, schoolId)

    if (normalizeExamStatus(exam.status) !== EXAM_STATUS.DRAFT) {
      throw new AppError(422, 'Subjects can be added only when exam is in draft status')
    }

    const subjects = payload.subjects || []
    const uniqueSubjectIds = new Set(subjects.map((item) => String(item.subjectId)))

    if (uniqueSubjectIds.size !== subjects.length) {
      throw new AppError(409, 'Duplicate subjects in request payload')
    }

    const subjectIds = subjects.map((item) => toObjectId(item.subjectId))

    const subjectDocs = await SubjectModel.find({
      _id: { $in: subjectIds },
      schoolId: toObjectId(schoolId),
    })
      .select('_id')
      .lean()

    if (subjectDocs.length !== subjectIds.length) {
      throw new AppError(404, 'One or more subjects not found for this school')
    }

    const existing = await ExamSubject.find({
      examId: exam._id,
      schoolId: toObjectId(schoolId),
      subjectId: { $in: subjectIds },
    })
      .select('subjectId')
      .lean()

    if (existing.length > 0) {
      throw new AppError(409, 'One or more subjects are already assigned to this exam')
    }

    const startDate = new Date(exam.startDate)
    const endDate = new Date(exam.endDate)

    const docs = subjects.map((item) => {
      const examDate = new Date(item.examDate)
      if (examDate < startDate || examDate > endDate) {
        throw new AppError(422, 'examDate must be between exam startDate and endDate')
      }

      if (Number(item.passMarks) > Number(item.maxMarks)) {
        throw new AppError(422, 'passMarks cannot be greater than maxMarks')
      }

      return {
        examId: exam._id,
        schoolId: toObjectId(schoolId),
        subjectId: toObjectId(item.subjectId),
        maxMarks: Number(item.maxMarks),
        passMarks: Number(item.passMarks),
        examDate,
      }
    })

    const created = await ExamSubject.insertMany(docs)

    return created
  },

  listExamSubjects: async (examId, schoolId) => {
    await ensureExam(examId, schoolId)

    return ExamSubject.find({
      examId: toObjectId(examId),
      schoolId: toObjectId(schoolId),
    })
      .populate('subjectId', 'name description status')
      .sort({ examDate: 1 })
      .lean()
  },

  upsertMarks: async (examId, payload, schoolId, teacherId) => {
    const exam = await ensureExam(examId, schoolId)
    const examStatus = normalizeExamStatus(exam.status)
    const marksList = payload.marks || []

    if (marksList.length === 0) {
      throw new AppError(422, 'marks payload is required')
    }

    if (!canEditMarks(examStatus)) {
      if (examStatus === EXAM_STATUS.RESULT_PUBLISHED) {
        throw new AppError(422, 'Marks are locked')
      }
      if (examStatus === EXAM_STATUS.SCHEDULED) {
        throw new AppError(422, 'Marks entry is allowed only after exam is completed')
      }
      throw new AppError(422, 'Marks entry is not allowed in draft status')
    }

    const subjectIds = [...new Set(marksList.map((item) => String(item.subjectId)))].map(toObjectId)
    const studentIds = [...new Set(marksList.map((item) => String(item.studentId)))].map(toObjectId)

    const [examSubjects, enrollments] = await Promise.all([
      ExamSubject.find({
        examId: exam._id,
        schoolId: toObjectId(schoolId),
        subjectId: { $in: subjectIds },
      }).lean(),
      Enrollment.find({
        schoolId: toObjectId(schoolId),
        classId: exam.classId,
        studentId: { $in: studentIds },
        result: 'active',
      })
        .select('studentId')
        .lean(),
    ])

    if (examSubjects.length !== subjectIds.length) {
      throw new AppError(422, 'Some subjects are not assigned to this exam')
    }

    const validStudentSet = new Set(enrollments.map((item) => String(item.studentId)))
    if (validStudentSet.size !== studentIds.length) {
      throw new AppError(422, 'Some students do not belong to this exam class')
    }

    const subjectRuleMap = new Map(examSubjects.map((item) => [String(item.subjectId), item]))

    const operations = marksList.map((item) => {
      const subjectRule = subjectRuleMap.get(String(item.subjectId))
      const marksValue = Number(item.marksObtained)

      if (!subjectRule) {
        throw new AppError(422, `Subject ${item.subjectId} is not assigned to this exam`)
      }

      if (marksValue < 0 || marksValue > Number(subjectRule.maxMarks)) {
        throw new AppError(
          422,
          `marksObtained for subject ${item.subjectId} must be between 0 and ${subjectRule.maxMarks}`
        )
      }

      return {
        updateOne: {
          filter: {
            examId: exam._id,
            subjectId: toObjectId(item.subjectId),
            studentId: toObjectId(item.studentId),
            schoolId: toObjectId(schoolId),
          },
          update: {
            $set: {
              marksObtained: marksValue,
              teacherId: toObjectId(teacherId),
            },
            $setOnInsert: {
              examId: exam._id,
              subjectId: toObjectId(item.subjectId),
              studentId: toObjectId(item.studentId),
              schoolId: toObjectId(schoolId),
            },
          },
          upsert: true,
        },
      }
    })

    if (operations.length > 0) {
      await ExamMarks.bulkWrite(operations, { ordered: false })
    }

    return {
      upsertedCount: operations.length,
    }
  },

  getExamMarks: async (examId, schoolId, query) => {
    const exam = await ensureExam(examId, schoolId)

    const page = Math.max(Number(query.page) || 1, 1)
    const limit = Math.min(Math.max(Number(query.limit) || 10, 1), 100)
    const skip = (page - 1) * limit

    const filter = {
      examId: exam._id,
      schoolId: toObjectId(schoolId),
    }

    if (query.studentId) {
      filter.studentId = toObjectId(query.studentId)
    }

    if (query.subjectId) {
      filter.subjectId = toObjectId(query.subjectId)
    }

    const [items, total] = await Promise.all([
      ExamMarks.find(filter)
        .populate('subjectId', 'name')
        .populate('studentId', 'firstName lastName admissionNumber')
        .populate('teacherId', 'name email')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ExamMarks.countDocuments(filter),
    ])

    return {
      items,
      pagination: {
        page,
        limit,
        totalItems: total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    }
  },

  generateResult: async (examId, schoolId) => {
    const session = await mongoose.startSession()

    try {
      session.startTransaction()

      const exam = await Exam.findOne({
        _id: toObjectId(examId),
        schoolId: toObjectId(schoolId),
        isDeleted: false,
      }).session(session)

      if (!exam) {
        throw new AppError(404, 'Exam not found')
      }

      const examStatus = normalizeExamStatus(exam.status)
      if (examStatus !== EXAM_STATUS.COMPLETED) {
        if (examStatus === EXAM_STATUS.RESULT_PUBLISHED) {
          throw new AppError(422, 'Results are already published (result_published) for this exam')
        }
        throw new AppError(422, 'Results can be generated only when exam status is completed')
      }

      const examSubjects = await ExamSubject.find({
        examId: exam._id,
        schoolId: toObjectId(schoolId),
      })
        .select('subjectId maxMarks passMarks')
        .lean()
        .session(session)

      if (examSubjects.length === 0) {
        throw new AppError(422, 'Cannot generate result without exam subjects')
      }

      const totalMaxMarks = examSubjects.reduce((sum, item) => sum + Number(item.maxMarks), 0)
      if (totalMaxMarks <= 0) {
        throw new AppError(422, 'Invalid total max marks for exam')
      }

      const subjectRuleMap = new Map(examSubjects.map((item) => [String(item.subjectId), item]))

      const students = await Enrollment.find({
        schoolId: toObjectId(schoolId),
        classId: exam.classId,
        result: 'active',
      })
        .select('studentId')
        .lean()
        .session(session)

      if (students.length === 0) {
        throw new AppError(422, 'No active students found in exam class')
      }

      const studentIds = students.map((item) => item.studentId)

      const marks = await ExamMarks.find({
        examId: exam._id,
        schoolId: toObjectId(schoolId),
        studentId: { $in: studentIds },
      })
        .select('studentId subjectId marksObtained')
        .lean()
        .session(session)

      const marksByStudent = new Map()
      for (const row of marks) {
        const key = String(row.studentId)
        if (!marksByStudent.has(key)) {
          marksByStudent.set(key, [])
        }
        marksByStudent.get(key).push(row)
      }

      const resultOps = []

      for (const student of students) {
        const studentKey = String(student.studentId)
        const rows = marksByStudent.get(studentKey) || []

        const subjectMarksMap = new Map(
          rows.map((row) => [String(row.subjectId), Number(row.marksObtained)])
        )

        let totalMarks = 0
        let isPass = true

        for (const subjectRule of examSubjects) {
          const obtained = subjectMarksMap.get(String(subjectRule.subjectId))
          const obtainedMarks = obtained !== undefined ? obtained : 0
          totalMarks += obtainedMarks

          if (obtainedMarks < Number(subjectRule.passMarks)) {
            isPass = false
          }
        }

        const percentage = Number(((totalMarks / totalMaxMarks) * 100).toFixed(2))
        const resultStatus = isPass ? 'pass' : 'fail'
        const grade = getGradeByPercentage(percentage)

        resultOps.push({
          updateOne: {
            filter: {
              examId: exam._id,
              studentId: toObjectId(student.studentId),
              schoolId: toObjectId(schoolId),
            },
            update: {
              $set: {
                totalMarks,
                percentage,
                grade,
                resultStatus,
              },
              $setOnInsert: {
                examId: exam._id,
                studentId: toObjectId(student.studentId),
                schoolId: toObjectId(schoolId),
              },
            },
            upsert: true,
          },
        })
      }

      if (resultOps.length > 0) {
        await ExamResult.bulkWrite(resultOps, {
          ordered: false,
          session,
        })
      }

      if (normalizeExamStatus(exam.status) !== EXAM_STATUS.RESULT_PUBLISHED) {
        exam.status = EXAM_STATUS.RESULT_PUBLISHED
        await exam.save({ session })
      }

      await session.commitTransaction()

      return {
        generatedCount: resultOps.length,
      }
    } catch (error) {
      await session.abortTransaction()
      throw error
    } finally {
      session.endSession()
    }
  },

  getExamResults: async (examId, schoolId, query) => {
    await ensureExam(examId, schoolId)

    const page = Math.max(Number(query.page) || 1, 1)
    const limit = Math.min(Math.max(Number(query.limit) || 10, 1), 100)
    const skip = (page - 1) * limit

    const filter = {
      examId: toObjectId(examId),
      schoolId: toObjectId(schoolId),
    }

    if (query.studentId) {
      filter.studentId = toObjectId(query.studentId)
    }

    if (query.resultStatus) {
      filter.resultStatus = query.resultStatus
    }

    const [items, total] = await Promise.all([
      ExamResult.find(filter)
        .populate('studentId', 'firstName lastName admissionNumber')
        .sort({ percentage: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ExamResult.countDocuments(filter),
    ])

    return {
      items: items.map((row) => ({
        ...row,
        examId: row.examId
          ? {
              ...row.examId,
              status: normalizeExamStatus(row.examId.status),
            }
          : row.examId,
      })),
      pagination: {
        page,
        limit,
        totalItems: total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    }
  },

  getStudentResults: async (studentId, schoolId, query) => {
    const page = Math.max(Number(query.page) || 1, 1)
    const limit = Math.min(Math.max(Number(query.limit) || 10, 1), 100)
    const skip = (page - 1) * limit

    const studentExists = await StudentDetails.findOne({
      _id: toObjectId(studentId),
      schoolId: toObjectId(schoolId),
    })
      .select('_id')
      .lean()

    if (!studentExists) {
      throw new AppError(404, 'Student not found for this school')
    }

    const filter = {
      studentId: toObjectId(studentId),
      schoolId: toObjectId(schoolId),
    }

    if (query.examId) {
      filter.examId = toObjectId(query.examId)
    }

    const [items, total] = await Promise.all([
      ExamResult.find(filter)
        .populate('examId', 'name startDate endDate status classId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ExamResult.countDocuments(filter),
    ])

    return {
      items,
      pagination: {
        page,
        limit,
        totalItems: total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    }
  },
  getExamTimetableService: async (examId, schoolId, requesterRole = 'ADMIN') => {
    try {
      const examObjectId = new mongoose.Types.ObjectId(examId)
      console.log(examId, schoolId, 'examObjectId in service')
      const exami = await Exam.findOne({
        _id: examId,
        schoolId: schoolId,
        isDeleted: false,
      }).lean()
      console.log(exami, 'exam in service')
      const statusMatchForRole =
        requesterRole === 'ADMIN' || requesterRole === 'SCHOOL_ADMIN'
          ? {}
          : {
              status: {
                $in: [
                  EXAM_STATUS.SCHEDULED,
                  EXAM_STATUS.COMPLETED,
                  EXAM_STATUS.RESULT_PUBLISHED,
                  EXAM_STATUS.LEGACY_PUBLISHED,
                ],
              },
            }

      const exam = await Exam.aggregate([
        {
          $match: {
            _id: new mongoose.Types.ObjectId(examId),
            schoolId: new mongoose.Types.ObjectId(schoolId),
            isDeleted: false,
            ...statusMatchForRole,
          },
        },
        {
          $lookup: {
            from: 'examsubjects',
            localField: '_id',
            foreignField: 'examId',
            as: 'subjects',
          },
        },
        {
          $unwind: '$subjects',
        },
        {
          $lookup: {
            from: 'subjects',
            localField: 'subjects.subjectId',
            foreignField: '_id',
            as: 'subjects.subject',
          },
        },
        {
          $unwind: '$subjects.subject',
        },
        {
          $group: {
            _id: '$_id',
            name: { $first: '$name' },
            startDate: { $first: '$startDate' },
            endDate: { $first: '$endDate' },
            status: { $first: '$status' },
            subjects: {
              $push: {
                subject: {
                  _id: '$subjects.subject._id',
                  name: '$subjects.subject.name',
                },
                maxMarks: '$subjects.maxMarks',
                passMarks: '$subjects.passMarks',
                examDate: '$subjects.examDate',
              },
            },
          },
        },
      ])

      if (!exam.length) {
        return {
          success: false,
          message: 'Exam not found',
        }
      }

      return {
        success: true,
        data: {
          ...exam[0],
          status: normalizeExamStatus(exam[0].status),
        },
      }
    } catch (error) {
      return {
        success: false,
        message: error.message,
      }
    }
  },
}
