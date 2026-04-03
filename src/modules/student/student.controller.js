const asyncHandler = require('../../utils/asyncHandler')
const { enrollStudent, getStudentProfile } = require('./student.service')
const { AppError } = require('../../utils/AppError')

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
    const userId = req.user._id
    const studentId = req.user.role === 'STUDENT' ? req.user._id : req.params.studentId
    const profile = await getStudentProfile(studentId)

    res.status(200).json({
      status: 200,
      message: 'Student profile retrieved successfully',
      data: profile,
    })
  }),
}
