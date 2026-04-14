const asyncHandler = require('../../utils/asyncHandler')
const { getParentDashboardService } = require('./dashboard.service')

module.exports = {
  getParentDashboard: asyncHandler(async (req, res) => {
    const userId = req.user.id
    const schoolId = req.user.school_id

    const result = await getParentDashboardService({ userId, schoolId })

    res.status(200).json({
      status: 200,
      message: 'Parent dashboard fetched successfully',
      data: result,
    })
  }),
}