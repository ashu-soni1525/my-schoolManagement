const dashboardService = require('./dashboard.service')
const asyncHandler = require('../../utils/asyncHandler')
const { AppError } = require('../../utils/AppError')
const os = require('os')
module.exports = {
  // getTeacherDashboard: asyncHandler(async (req, res) => {
  //   const teacherId = req.user.id
  //   console.log('Teacher ID:', teacherId)
  //   const schoolId = req.user.school_id

  //   const month = parseInt(req.query.month)
  //   const year = parseInt(req.query.year)

  //   if (!month || !year) {
  //     throw new AppError(400, 'Month and Year required')
  //   }

  //   const data = await dashboardService.getTeacherDashboard(
  //     teacherId,
  //     schoolId,
  //     month,
  //     year
  //   )

  //   res.status(200).json({
  //     success: true,
  //     message: 'Dashboard fetched successfully',
  //     data,
  //   })
  // }),
  getTeacherDashboard: asyncHandler(async (req, res) => {
    const teacherId = req.user.id
    const schoolId = req.user.school_id

    const { type = 'month', startDate, endDate } = req.query

    const data = await dashboardService.getTeacherDashboard(teacherId, schoolId, {
      type,
      startDate,
      endDate,
    })

    res.status(200).json({
      success: true,
      message: 'Dashboard fetched successfully',
      data,
    })
  }),

  getStudentDashboardController: asyncHandler(async (req, res) => {
    const schoolId = req.schoolId || req.user.school_id
    const userId = req.user.id

    const data = await dashboardService.getStudentDashboard({ userId, schoolId })

    res.status(200).json({
      status: 200,
      message: 'Student dashboard fetched successfully',
      data,
    })
  }),
}
