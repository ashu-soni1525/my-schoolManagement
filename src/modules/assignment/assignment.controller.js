const assignmentService = require('./assignment.service')
const asyncHandler = require('../../utils/asyncHandler')
const { AppError } = require('../../utils/AppError')
const os = require('os')
// const constant = require('../../../utils/constant')
module.exports = {
  uploadAssignmentController: asyncHandler(async (req, res) => {
    const teacherId = req.user.id
    const schoolId = req.user.school_id

    const { classId, sectionId, subjectId, title, description, dueDate } = req.body

    const file = req.file

    const result = await assignmentService.uploadAssignment(
      teacherId,
      schoolId,
      classId,
      sectionId,
      subjectId,
      title,
      description,
      dueDate,
      file
    )

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json(result)
  }),
  getAssignmentsController: asyncHandler(async (req, res) => {
    const teacherId = req.user.id
    const schoolId = req.user.school_id

    const {
      academicSessionId,
      classId,
      sectionId,
      subjectId,
      keyword,
      page = 1,
      limit = 10,
    } = req.query

    const result = await assignmentService.getAssignments(
      teacherId,
      schoolId,
      academicSessionId,
      classId,
      sectionId,
      subjectId,
      keyword,
      parseInt(page),
      parseInt(limit)
    )

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json(result)
  }),

  deleteAssignmentController: asyncHandler(async (req, res) => {
    const teacherId = req.user.id
    const schoolId = req.user.school_id
    const { assignmentId } = req.params

    const result = await assignmentService.deleteAssignment(teacherId, schoolId, assignmentId)

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json(result)
  }),

  updateAssignmentController: asyncHandler(async (req, res) => {
    const teacherId = req.user.id
    const schoolId = req.user.school_id
    const { assignmentId } = req.params

    const { classId, sectionId, subjectId, title, description, dueDate } = req.body

    const file = req.file

    const result = await assignmentService.updateAssignment(
      teacherId,
      schoolId,
      assignmentId,
      classId,
      sectionId,
      subjectId,
      title,
      description,
      dueDate,
      file
    )

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json(result)
  }),
  getTeacherSubmissions: asyncHandler(async (req, res) => {
    const teacherId = req.user.id
    const schoolId = req.user.school_id

    const { assignmentId, classId, sectionId, submissionId } = req.query

    const result = await assignmentService.getTeacherSubmissions({
      teacherId,
      schoolId,
      assignmentId,
      classId,
      sectionId,
      submissionId,
    })

    res.status(200).json(result)
  }),

  giveSubmissionFeedbackController: asyncHandler(async (req, res) => {
    const teacherId = req.user.id
    console.log(teacherId, 'teacherId')
    const schoolId = req.user.school_id
    console.log(schoolId, 'schoolId')
    const { submissionId } = req.params
    const { feedback } = req.body

    if (!submissionId) {
      throw new AppError(400, 'SUBMISSION_ID_REQUIRED')
    }

    if (!feedback) {
      throw new AppError(400, 'FEEDBACK_REQUIRED')
    }

    const result = await assignmentService.giveSubmissionFeedback({
      teacherId,
      schoolId,
      submissionId,
      feedback,
    })

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json(result)
  }),
  getSubmissionReport: asyncHandler(async (req, res) => {
    const teacherId = req.user.id
    console.log(teacherId, 'teacherId')
    const schoolId = req.user.school_id
    console.log(schoolId, 'schoolId')
    const { assignmentId, classId, sectionId, studentId } = req.query

    const result = await assignmentService.getSubmissionReportService({
      teacherId,
      schoolId,
      assignmentId,
      classId,
      sectionId,
      studentId,
    })

    res.status(200).json(result)
  }),
}
