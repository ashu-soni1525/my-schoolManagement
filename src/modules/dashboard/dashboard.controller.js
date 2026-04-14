const asyncHandler = require('../../utils/asyncHandler')
const dashboardService = require('./dashboard.service')

module.exports = {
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
