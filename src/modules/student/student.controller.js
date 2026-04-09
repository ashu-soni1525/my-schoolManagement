const asyncHandler = require('../../utils/asyncHandler')
const {
  enrollStudent,
  getStudentProfile,
  getStudentById,
  getAllStudents,
  submitAssignment,
  getAssignmentsForStudent,
  getStudentSubjects,
  getAssignmentsForStudentService,
  getStudentSubmissionsService,
  getStudentExamTimetableService,
  getStudentProfileDashboardService,
} = require('./student.service')
const { AppError } = require('../../utils/AppError')
const { canAccessStudentData } = require('../../acf/student')
const studentDetailsModel = require('./studentDetails.model')

const getStudentDetailByUserId = async (userId, schoolId) => {
  const studentDetail = await studentDetailsModel.findOne({ userId, schoolId }).select('_id')
  if (!studentDetail) throw new AppError(404, 'Student profile not found for this user')
  return studentDetail
}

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
    const schoolId = req.user.school_id
    if (!schoolId) throw new AppError(400, 'School context missing')

    let studentId = req.params.studentId

    // Auto‑resolve for STUDENT role
    if (req.user.role === 'STUDENT') {
      const studentDetail = await getStudentDetailByUserId(req.user.id, schoolId)
      studentId = studentDetail.userId // use StudentDetails._id as the target identifier
    }

    // For other roles, studentId must be provided
    if (!studentId) {
      throw new AppError(400, 'studentId is required')
    }

    // Authorisation check (now using the resolved studentId)
    const allowed = await canAccessStudentData(req.user, schoolId, studentId, 'view')
    if (!allowed) throw new AppError(403, 'You do not have permission to view this student')

    // Fetch the student data (the service expects studentId = StudentDetails._id)
    const result = await getStudentById(studentId, schoolId, req.user)
    res.status(200).json({ status: 200, data: result })
  }),

  //////////////------------ SUBMISSION------------------////////////////

  submitAssignmentController: asyncHandler(async (req, res) => {
    const studentId = req.user.id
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
  getStudentSubjects: async (req, res) => {
    try {
      const { studentId } = req.query
      const schoolId = req.user.school_id

      if (!studentId) {
        return res.status(400).json({
          success: false,
          message: 'studentId are required',
        })
      }

      const subjects = await getStudentSubjects({
        studentId,
        schoolId,
        // sessionId
      })

      return res.status(200).json({
        success: true,
        data: subjects,
      })
    } catch (error) {
      console.error(error)

      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message,
      })
    }
  },
  getStudentExamTimetableController: asyncHandler(async (req, res) => {
    const schoolId = req.schoolId || req.user.school_id
    const userId = req.user.id

    const timetableData = await getStudentExamTimetableService({ userId, schoolId })

    res.status(200).json({
      status: 200,
      message: 'Student exam timetable fetched successfully',
      data: timetableData,
    })
  }),
  getMyProfileController: asyncHandler(async (req, res) => {
    const schoolId = req.schoolId || req.user.school_id
    const userId = req.user.id

    const profileData = await getStudentProfileDashboardService({ userId, schoolId })

    res.status(200).json({
      status: 200,
      message: 'Student profile fetched successfully',
      data: profileData,
    })
  }),
}
