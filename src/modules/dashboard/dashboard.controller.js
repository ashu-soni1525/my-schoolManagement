const dashboardService = require('./dashboard.service')
const asyncHandler = require('../../utils/asyncHandler')
const { AppError } = require('../../utils/AppError')

const AcademicSession = require('../academic_session/academic_session.model')
const { getDateRange } = require('./dashboard.helper')
const { default: mongoose } = require('mongoose')
const { redisClient } = require('../../config/redis')

const validRanges = ['today', 'week', 'month', 'quarter', 'year', 'custom', 'academicSession']
module.exports = {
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
  getParentDashboard: asyncHandler(async (req, res) => {
    const userId = req.user.id
    const schoolId = req.user.school_id

    const result = await dashboardService.getParentDashboardService({ userId, schoolId })

    res.status(200).json({
      status: 200,
      message: 'Parent dashboard fetched successfully',
      data: result,
    })
  }),

  getAdminAnalytics: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    if (!schoolId) throw new AppError(400, 'School context missing')

    let { range, startDate, endDate, academicSessionId, classId, sectionId } = req.query

    const cacheKey = `analytics:${schoolId}:${range || 'year'}:${academicSessionId || ''}:${classId || ''}:${sectionId || ''}:${startDate || ''}: ${endDate || ''}`

    const cachedData = await redisClient.get(cacheKey)
    if (cachedData) {
      return res.status(200).json({
        status: 200,
        message: 'Comprehensive analytics retrieved successfully (cached)',
        data: JSON.parse(cachedData),
      })
    }

    if (range && !validRanges.includes(range)) {
      throw new AppError(400, `Invalid range. Allowed: ${validRanges.join(', ')}`)
    }
    range = range || 'year'

    let academicSession = null
    if (range === 'academicSession') {
      if (academicSessionId) {
        academicSession = await AcademicSession.findById(academicSessionId).lean()
        if (!academicSession) throw new AppError(404, 'Academic session not found')
      } else {
        academicSession = await AcademicSession.findOne({ schoolId, status: 'active' }).lean()
        if (!academicSession) throw new AppError(400, 'No active academic session found')
      }
    }

    const { startDate: finalStart, endDate: finalEnd } = getDateRange(
      range,
      startDate,
      endDate,
      academicSession
    )

    const classFilter = classId && mongoose.Types.ObjectId.isValid(classId) ? classId : null
    const sectionFilter = sectionId && mongoose.Types.ObjectId.isValid(sectionId) ? sectionId : null

    const analytics = await dashboardService.getAdminAnalytics(
      schoolId,
      range,
      finalStart,
      finalEnd,
      classFilter,
      sectionFilter
    )

    await redisClient.setex(cacheKey, 300, JSON.stringify(analytics))

    res.status(200).json({
      status: 200,
      message: 'Comprehensive analytics retrieved successfully',
      data: analytics,
    })
  }),
}
