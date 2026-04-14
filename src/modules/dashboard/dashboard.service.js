// services/analytics.service.js
const mongoose = require('mongoose');
const { buildAnalyticsPipeline, formatAnalyticsResponse } = require('./dashboard.helper');

const getComprehensiveAnalytics = async (schoolId, range, startDate, endDate, classId, sectionId) => {
  const pipeline = buildAnalyticsPipeline(schoolId, range, startDate, endDate, classId, sectionId);
  
  // ✅ Correct: pass allowDiskUse as an option to aggregate()
  const [result] = await mongoose.connection.db
    .collection('users')   // starting collection doesn't matter (we use $lookup)
    .aggregate(pipeline, { allowDiskUse: true })
    .toArray();

  if (!result) {
    // Return empty structure if no data
    return formatAnalyticsResponse({}, range, startDate, endDate);
  }

  return formatAnalyticsResponse(result, range, startDate, endDate);
};

module.exports = { getComprehensiveAnalytics };