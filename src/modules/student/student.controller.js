const asyncHandler = require('../../utils/asyncHandler')
const {
  enrollStudent,
  getStudentProfile,
  getStudentById,
  getAllStudents,
  submitAssignment,
  getAssignmentsForStudent,
  getAssignmentsForStudentService,
  getStudentSubmissionsService,
} = require('./student.service')
const { AppError } = require('../../utils/AppError')
const { canAccessStudentData } = require('../../acf/student')

module.exports = {
  enrollStudent: asyncHandler(async (req, res, next) => {
    const schoolId = req.user?.school_id
    const adminId = req.user._id

    const result = await enrollStudent(req.body, schoolId, adminId)

    res.status(201).json({
      status: 201,
      message: 'Student enrolled successfully. Credentials sent to email.',
      data: result,
    })
  }),

  getProfile: asyncHandler(async (req, res, next) => {
    const studentId = req.user.role === 'STUDENT' ? req.user._id : req.params.studentId
    const profile = await getStudentProfile(studentId, req.user)

    res.status(200).json({
      status: 200,
      message: 'Student profile retrieved successfully',
      data: profile,
    })
  }),

  getAllStudents: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    if (!schoolId) throw new AppError(400, 'School context missing')

    // Role-based: Admin/Teacher can list; Student/Parent cannot list all (they use single student API)
    if (!['SUPER_ADMIN', 'ADMIN', 'TEACHER'].includes(req.user.role)) {
      throw new AppError(403, 'You are not authorized to list all students')
    }

    const result = await getAllStudents(schoolId, req.query, req.user)
    res.status(200).json({ status: 200, data: result })
  }),

  // Get single student by ID
  getStudentById: asyncHandler(async (req, res) => {
    const { studentId } = req.params
    const schoolId = req.user.school_id
    if (!schoolId) throw new AppError(400, 'School context missing')

    const allowed = await canAccessStudentData(req.user, schoolId, studentId, 'view')
    if (!allowed) throw new AppError(403, 'You do not have permission to view this student')

    const result = await getStudentById(studentId, schoolId, req.user)
    res.status(200).json({ status: 200, data: result })
  }),

  //////////////------------ SUBMISSION------------------////////////////

  submitAssignmentController: asyncHandler(async (req, res) => {
    const studentId = req.user.id
    console.log('Student ID from token:', studentId)
    const schoolId = req.user.school_id
    const { assignmentId, classId, sectionId } = req.body
    const files = req.files?.length ? req.files : req.file ? [req.file] : []

    const result = await submitAssignment(
      studentId,
      schoolId,
      assignmentId,
      classId,
      sectionId,
      files
    )

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json(result)
  }),
  //   getAssignmentsForStudentController: asyncHandler(async (req, res) => {
  //   const studentId = req.user.id
  //     const schoolId = req.user.school_id
  //     console.log('Fetching assignments for student:', studentId, 'in school:', schoolId)
  //   const { title, subjectId, page = 1, limit = 10 } = req.query
  //   const result = await getAssignmentsForStudent(
  //     studentId,
  //     schoolId,
  //     title,
  //     subjectId,
  //     parseInt(page),
  //     parseInt(limit)
  //   )

  //   if (!result.success) {
  //     throw new AppError(400, result.message)
  //   }

  //   res.status(200).json(result)
  // })
  getAssignmentsForStudentController: asyncHandler(async (req, res) => {
    const studentId = req.user.id
    console.log('Fetching assignments for student:', studentId)
    const schoolId = req.user.school_id
    console.log('School ID from token:', schoolId)
    const { title, subjectId, page = 1, limit = 10 } = req.query

    const result = await getAssignmentsForStudentService({
      studentId,
      schoolId,
      title,
      subjectId,
      page: parseInt(page),
      limit: parseInt(limit),
    })

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json(result)
  }),

  getStudentSubmissionsController: asyncHandler(async (req, res) => {
    const studentId = req.user.id
    const schoolId = req.user.school_id

    const { page = 1, limit = 10 } = req.query

    const result = await getStudentSubmissionsService({
      studentId,
      schoolId,
      page: parseInt(page),
      limit: parseInt(limit),
    })

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json(result)
  }),
}
