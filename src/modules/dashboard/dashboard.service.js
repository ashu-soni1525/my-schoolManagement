// services/analytics.service.js
const mongoose = require('mongoose')
const { buildAnalyticsPipeline, formatAnalyticsResponse } = require('./dashboard.helper')

const getComprehensiveAnalytics = async (
  schoolId,
  range,
  startDate,
  endDate,
  classId,
  sectionId
) => {
  const pipeline = buildAnalyticsPipeline(schoolId, range, startDate, endDate, classId, sectionId)

  const [result] = await mongoose.connection.db
    .collection('users')
    .aggregate(pipeline, { allowDiskUse: true })
    .toArray()

  if (!result) {
    return formatAnalyticsResponse({}, range, startDate, endDate)
  }

  return formatAnalyticsResponse(result, range, startDate, endDate)
}

module.exports = { getComprehensiveAnalytics }
