// controllers/analytics.controller.js
const asyncHandler = require('../../utils/asyncHandler')
const { AppError } = require('../../utils/AppError')
const AcademicSession = require('../academic_session/academic_session.model')
const { getDateRange } = require('./dashboard.helper')
const { getComprehensiveAnalytics } = require('./dashboard.service')
const { default: mongoose } = require('mongoose')
const { redisClient } = require('../../config/redis')

const validRanges = ['today', 'week', 'month', 'quarter', 'year', 'custom', 'academicSession']

exports.getAdminAnalytics = asyncHandler(async (req, res) => {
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

  const analytics = await getComprehensiveAnalytics(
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
})
