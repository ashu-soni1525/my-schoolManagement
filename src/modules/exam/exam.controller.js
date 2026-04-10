const mongoose = require('mongoose')
const asyncHandler = require('../../utils/asyncHandler')
const { AppError } = require('../../utils/AppError')
const response = require('../../utils/response')
const examService = require('./exam.service')
const StudentDetails = require('../student/studentDetails.model')

const getSchoolIdFromRequest = (req) => req.schoolId || req.user?.school_id
const getValidatedSchoolId = (req) => {
  const schoolId = getSchoolIdFromRequest(req)

  if (!schoolId || !mongoose.Types.ObjectId.isValid(schoolId)) {
    throw new AppError(422, 'Invalid school Id')
  }

  return schoolId
}

module.exports = {
  createExam: asyncHandler(async (req, res) => {
    const schoolId = getValidatedSchoolId(req)
    const exam = await examService.createExam(req.body, schoolId, req.user.id)

    res.status(201)
    return response.success(res, {
      message: 'Exam created successfully',
      results: exam,
    })
  }),

  listExams: asyncHandler(async (req, res) => {
    const schoolId = getValidatedSchoolId(req)
    const data = await examService.listExams(schoolId, req.query)

    return response.success(res, {
      message: 'Exams fetched successfully',
      results: data.items,
      pagination: data.pagination,
    })
  }),

  getExamById: asyncHandler(async (req, res) => {
    const schoolId = getValidatedSchoolId(req)
    const exam = await examService.getExamById(req.params.id, schoolId)

    return response.success(res, {
      message: 'Exam fetched successfully',
      results: exam,
    })
  }),

  updateExam: asyncHandler(async (req, res) => {
    const schoolId = getValidatedSchoolId(req)
    const exam = await examService.updateExam(req.params.id, req.body, schoolId)

    return response.success(res, {
      message: 'Exam updated successfully',
      results: exam,
    })
  }),

  deleteExam: asyncHandler(async (req, res) => {
    const schoolId = getValidatedSchoolId(req)
    const result = await examService.deleteExam(req.params.id, schoolId)

    return response.success(res, {
      message: 'Exam deleted successfully',
      results: result,
    })
  }),

  addExamSubjects: asyncHandler(async (req, res) => {
    const schoolId = getValidatedSchoolId(req)
    const subjects = await examService.addSubjectsToExam(req.params.id, req.body, schoolId)

    res.status(201)
    return response.success(res, {
      message: 'Subjects added to exam successfully',
      results: subjects,
    })
  }),

  getExamSubjects: asyncHandler(async (req, res) => {
    const schoolId = getValidatedSchoolId(req)
    const subjects = await examService.listExamSubjects(req.params.id, schoolId)

    return response.success(res, {
      message: 'Exam subjects fetched successfully',
      results: subjects,
    })
  }),

  upsertMarks: asyncHandler(async (req, res) => {
    const schoolId = getValidatedSchoolId(req)
    const result = await examService.upsertMarks(req.params.id, req.body, schoolId, req.user.id)

    return response.success(res, {
      message: 'Marks saved successfully',
      results: result,
    })
  }),

  getExamMarks: asyncHandler(async (req, res) => {
    const schoolId = getValidatedSchoolId(req)
    const data = await examService.getExamMarks(req.params.id, schoolId, req.query)

    return response.success(res, {
      message: 'Exam marks fetched successfully',
      results: data.items,
      pagination: data.pagination,
    })
  }),

  generateResult: asyncHandler(async (req, res) => {
    const schoolId = getValidatedSchoolId(req)
    const result = await examService.generateResult(req.params.id, schoolId)

    return response.success(res, {
      message: 'Result generated successfully',
      results: result,
    })
  }),

  getExamResults: asyncHandler(async (req, res) => {
    const schoolId = getValidatedSchoolId(req)
    const data = await examService.getExamResults(req.params.id, schoolId, req.query)

    return response.success(res, {
      message: 'Exam results fetched successfully',
      results: data.items,
      pagination: data.pagination,
    })
  }),

  getStudentResults: asyncHandler(async (req, res) => {
    const schoolId = getValidatedSchoolId(req)

    if (req.user.role === 'STUDENT') {
      const currentStudent = await StudentDetails.findOne({
        userId: req.user.id,
        schoolId,
      })
        .select('_id')
        .lean()

      if (!currentStudent) {
        throw new AppError(404, 'Student profile not found')
      }

      if (String(currentStudent._id) !== String(req.params.id)) {
        throw new AppError(403, 'Students can only view their own results')
      }
    }

    const data = await examService.getStudentResults(req.params.id, schoolId, req.query)

    return response.success(res, {
      message: 'Student results fetched successfully',
      results: data.items,
      pagination: data.pagination,
    })
  }),
  getExamTimetable: asyncHandler(async (req, res) => {
    try {
      const { examId } = req.params
      const schoolId = req.user.school_id

      const result = await examService.getExamTimetableService(examId, schoolId, req.user.role)

      if (!result.success) {
        return res.status(400).send(result)
      }

      return res.status(200).send(result)
    } catch (error) {
      return res.status(500).send({
        success: false,
        message: error.message,
      })
    }
  }),
}
