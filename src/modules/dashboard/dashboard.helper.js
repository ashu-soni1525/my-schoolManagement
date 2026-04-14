const { default: mongoose } = require('mongoose')

const getWorkingDaysCount = (startDate, endDate, excludeWeekends = true, holidays = []) => {
  let count = 0
  const current = new Date(startDate)
  const holidaySet = new Set(holidays.map((h) => h.toISOString().slice(0, 10)))
  while (current <= endDate) {
    const day = current.getDay()
    const isWeekend = excludeWeekends && (day === 0 || day === 6)
    const dateStr = current.toISOString().slice(0, 10)
    const isHoliday = holidaySet.has(dateStr)
    if (!isWeekend && !isHoliday) count++
    current.setDate(current.getDate() + 1)
  }
  return count
}

// ---------- Date Helpers ----------
const getDateRange = (range, customStartDate, customEndDate, academicSession = null) => {
  const now = new Date()
  let startDate, endDate

  if (range === 'academicSession' && academicSession) {
    startDate = new Date(academicSession.startDate)
    endDate = new Date(academicSession.endDate)
    return { startDate, endDate }
  }

  switch (range) {
    case 'today':
      startDate = new Date(now.setHours(0, 0, 0, 0))
      endDate = new Date(now.setHours(23, 59, 59, 999))
      break
    case 'week':
      startDate = new Date(now.setDate(now.getDate() - 7))
      startDate.setHours(0, 0, 0, 0)
      endDate = new Date()
      break
    case 'month':
      startDate = new Date(now.getFullYear(), now.getMonth(), 1)
      endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999)
      break
    case 'quarter':
      const quarter = Math.floor(now.getMonth() / 3)
      startDate = new Date(now.getFullYear(), quarter * 3, 1)
      endDate = new Date(now.getFullYear(), (quarter + 1) * 3, 0, 23, 59, 59, 999)
      break
    case 'year':
      startDate = new Date(now.getFullYear(), 0, 1)
      endDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999)
      break
    case 'custom':
      startDate = new Date(customStartDate)
      startDate.setHours(0, 0, 0, 0)
      endDate = new Date(customEndDate)
      endDate.setHours(23, 59, 59, 999)
      break
    default:
      startDate = new Date(now.getFullYear(), 0, 1)
      endDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999)
  }
  return { startDate, endDate }
}

const getTimeLabels = (range, startDate, endDate) => {
  const start = new Date(startDate)
  const end = new Date(endDate)
  const labels = []

  switch (range) {
    case 'today':
      return ['Today']
    case 'week': {
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      const current = new Date(start)
      while (current <= end) {
        labels.push(days[current.getDay()])
        current.setDate(current.getDate() + 1)
      }
      return labels
    }
    case 'month': {
      const daysInMonth = end.getDate()
      for (let i = 1; i <= daysInMonth; i++) labels.push(i.toString())
      return labels
    }
    case 'quarter':
    case 'year':
    case 'custom':
    case 'academicSession': {
      const months = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
      ]
      const current = new Date(start)
      const seen = new Set()
      while (current <= end) {
        const monthName = months[current.getMonth()]
        if (!seen.has(monthName)) {
          labels.push(monthName)
          seen.add(monthName)
        }
        current.setMonth(current.getMonth() + 1)
      }
      return labels
    }
    default:
      return []
  }
}

const getGroupFormat = (range, fieldName = '$date') => {
  switch (range) {
    case 'today':
      return { $dateToString: { format: '%H:00', date: fieldName } }
    case 'week':
      return { $dateToString: { format: '%Y-%m-%d', date: fieldName } }
    case 'month':
      return { $dayOfMonth: fieldName }
    case 'quarter':
    case 'year':
    case 'custom':
    case 'academicSession':
    default:
      return { $month: fieldName }
  }
}

// ---------- Mapping Helper (for chart data) ----------
const mapDataToLabels = (dataArray, range, timeLabels, valueKey = 'count') => {
  if (!Array.isArray(dataArray)) return new Array(timeLabels.length).fill(0)
  const result = new Array(timeLabels.length).fill(0)

  switch (range) {
    case 'today': {
      const total = dataArray.reduce((sum, item) => sum + (item[valueKey] || 0), 0)
      result[0] = total
      break
    }
    case 'week': {
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      dataArray.forEach((item) => {
        if (item._id) {
          const date = new Date(item._id)
          const dayName = days[date.getDay()]
          const index = timeLabels.indexOf(dayName)
          if (index !== -1) result[index] = item[valueKey] || 0
        }
      })
      break
    }
    case 'month': {
      dataArray.forEach((item) => {
        const day = parseInt(item._id)
        const index = day - 1
        if (index >= 0 && index < timeLabels.length) result[index] = item[valueKey] || 0
      })
      break
    }
    case 'quarter':
    case 'year':
    case 'custom':
    case 'academicSession': {
      const months = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
      ]
      dataArray.forEach((item) => {
        const monthNum = parseInt(item._id)
        const monthName = months[monthNum - 1]
        const index = timeLabels.indexOf(monthName)
        if (index !== -1) result[index] = item[valueKey] || 0
      })
      break
    }
  }
  return result
}

// ---------- Main Pipeline Builder ----------
const buildAnalyticsPipeline = (schoolId, range, startDate, endDate, classId, sectionId) => {
  const groupFormat = getGroupFormat(range)
  const dateMatch = { $gte: startDate, $lte: endDate }

  const classFilter = classId ? { classId: new mongoose.Types.ObjectId(classId) } : {}
  const sectionFilter = sectionId ? { sectionId: new mongoose.Types.ObjectId(sectionId) } : {}

  return [
    { $match: { _id: { $exists: true } } },
    { $limit: 1 },

    // ========== STUDENT ATTENDANCE (unchanged) ==========
    {
      $lookup: {
        from: 'attendances',
        pipeline: [
          {
            $match: {
              schoolId: new mongoose.Types.ObjectId(schoolId),
              type: 'student',
              date: dateMatch,
              ...classFilter,
              ...sectionFilter,
            },
          },
          { $unwind: '$studentEntries' },
          {
            $facet: {
              overview: [
                {
                  $group: {
                    _id: null,
                    totalPresent: {
                      $sum: {
                        $cond: [
                          { $in: ['$studentEntries.status', ['present', 'late', 'half-day']] },
                          1,
                          0,
                        ],
                      },
                    },
                    totalAbsent: {
                      $sum: { $cond: [{ $eq: ['$studentEntries.status', 'absent'] }, 1, 0] },
                    },
                    totalEntries: { $sum: 1 },
                  },
                },
                {
                  $project: {
                    _id: 0,
                    totalPresent: 1,
                    totalAbsent: 1,
                    totalEntries: 1,
                    attendanceRate: {
                      $round: [
                        {
                          $multiply: [
                            { $divide: ['$totalPresent', { $max: ['$totalEntries', 1] }] },
                            100,
                          ],
                        },
                        1,
                      ],
                    },
                  },
                },
              ],
              trends: [
                {
                  $group: {
                    _id: getGroupFormat(range, '$date'),
                    presentCount: {
                      $sum: {
                        $cond: [
                          { $in: ['$studentEntries.status', ['present', 'late', 'half-day']] },
                          1,
                          0,
                        ],
                      },
                    },
                    totalCount: { $sum: 1 },
                  },
                },
                {
                  $project: {
                    _id: 1,
                    rate: {
                      $round: [
                        { $multiply: [{ $divide: ['$presentCount', '$totalCount'] }, 100] },
                        1,
                      ],
                    },
                  },
                },
                { $sort: { _id: 1 } },
              ],
            },
          },
          { $project: { overview: { $arrayElemAt: ['$overview', 0] }, trends: 1 } },
        ],
        as: 'attendanceAnalytics',
      },
    },

    // ========== TEACHER ATTENDANCE (FIXED) ==========
    {
      $lookup: {
        from: 'staffs',
        let: { schoolId: new mongoose.Types.ObjectId(schoolId) },
        pipeline: [
          { $match: { $expr: { $eq: ['$school_id', '$$schoolId'] }, status: 'active' } },
          {
            $lookup: {
              from: 'roles',
              localField: 'roleId',
              foreignField: '_id',
              as: 'role',
            },
          },
          { $unwind: '$role' },
          { $match: { 'role.name': { $regex: '^TEACHER$', $options: 'i' } } },
          { $project: { teacherId: '$user_id', name: 1, _id: 0 } },
        ],
        as: 'allTeachers',
      },
    },
    {
      $lookup: {
        from: 'attendances',
        let: { schoolId: new mongoose.Types.ObjectId(schoolId), start: startDate, end: endDate },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$schoolId', '$$schoolId'] },
                  { $eq: ['$type', 'teacher'] },
                  { $gte: ['$date', '$$start'] },
                  { $lte: ['$date', '$$end'] },
                ],
              },
            },
          },
          {
            $addFields: {
              normalisedDate: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
            },
          },
          {
            $lookup: {
              from: 'holidays',
              let: { schoolId: '$$schoolId', start: '$$start', end: '$$end' },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ['$schoolId', '$$schoolId'] },
                        { $gte: ['$date', '$$start'] },
                        { $lte: ['$date', '$$end'] },
                      ],
                    },
                  },
                },
                {
                  $addFields: {
                    normalisedHoliday: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
                  },
                },
                { $project: { normalisedHoliday: 1 } },
              ],
              as: 'holidays',
            },
          },
          {
            $addFields: {
              dayOfWeek: { $dayOfWeek: '$date' },
              isWeekend: { $in: ['$dayOfWeek', [1, 7]] }, // Sunday=1, Saturday=7
              isHoliday: { $in: ['$normalisedDate', '$holidays.normalisedHoliday'] },
            },
          },
          { $match: { isWeekend: false, isHoliday: false } },
          {
            $group: {
              _id: getGroupFormat(range, '$date'),
              presentCount: {
                $sum: {
                  $cond: [
                    { $or: [{ $ne: ['$checkInTime', null] }, { $ne: ['$checkOutTime', null] }] },
                    1,
                    0,
                  ],
                },
              },
            },
          },
          { $sort: { _id: 1 } },
        ],
        as: 'teacherAttendanceByDate',
      },
    },

    // ========== ENROLLMENT ANALYTICS ==========
    {
      $lookup: {
        from: 'enrollments',
        pipeline: [
          {
            $match: {
              schoolId: new mongoose.Types.ObjectId(schoolId),
              enrolledAt: dateMatch,
              ...classFilter,
              ...sectionFilter,
            },
          },
          {
            $facet: {
              overview: [
                {
                  $group: {
                    _id: null,
                    totalEnrollments: { $sum: 1 },
                    promoted: { $sum: { $cond: [{ $eq: ['$result', 'promoted'] }, 1, 0] } },
                    detained: { $sum: { $cond: [{ $eq: ['$result', 'detained'] }, 1, 0] } },
                    transferred: { $sum: { $cond: [{ $eq: ['$result', 'transferred'] }, 1, 0] } },
                  },
                },
              ],
              trends: [
                {
                  $group: {
                    _id: getGroupFormat(range, '$enrolledAt'),
                    count: { $sum: 1 },
                  },
                },
                { $sort: { _id: 1 } },
              ],
            },
          },
          { $project: { overview: { $arrayElemAt: ['$overview', 0] }, trends: 1 } },
        ],
        as: 'enrollmentAnalytics',
      },
    },

    // ========== STUDENT DISTRIBUTION ==========
    {
      $lookup: {
        from: 'studentdetails',
        pipeline: [
          { $match: { schoolId: new mongoose.Types.ObjectId(schoolId), isActive: true } },
          {
            $lookup: {
              from: 'enrollments',
              localField: 'userId',
              foreignField: 'studentId',
              as: 'currentEnrollment',
            },
          },
          { $unwind: { path: '$currentEnrollment', preserveNullAndEmptyArrays: true } },
          {
            $group: {
              _id: {
                classId: '$currentEnrollment.classId',
                sectionId: '$currentEnrollment.sectionId',
                gender: '$gender',
              },
              count: { $sum: 1 },
            },
          },
          {
            $facet: {
              byClass: [
                { $group: { _id: '$_id.classId', count: { $sum: '$count' } } },
                {
                  $lookup: { from: 'classes', localField: '_id', foreignField: '_id', as: 'class' },
                },
                { $unwind: { path: '$class', preserveNullAndEmptyArrays: true } },
                { $project: { name: '$class.name', count: 1 } },
                { $sort: { count: -1 } },
              ],
              byGender: [
                { $group: { _id: '$_id.gender', count: { $sum: '$count' } } },
                { $project: { gender: '$_id', count: 1, _id: 0 } },
              ],
              bySection: [
                { $group: { _id: '$_id.sectionId', count: { $sum: '$count' } } },
                {
                  $lookup: {
                    from: 'sections',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'section',
                  },
                },
                { $unwind: { path: '$section', preserveNullAndEmptyArrays: true } },
                { $project: { name: '$section.name', count: 1 } },
                { $sort: { count: -1 } },
              ],
            },
          },
        ],
        as: 'studentDistribution',
      },
    },

    // ========== TEACHER DISTRIBUTION ==========
    {
      $lookup: {
        from: 'staffs',
        pipeline: [
          { $match: { school_id: new mongoose.Types.ObjectId(schoolId), status: 'active' } },
          {
            $lookup: {
              from: 'roles',
              localField: 'roleId',
              foreignField: '_id',
              as: 'role',
            },
          },
          { $unwind: { path: '$role', preserveNullAndEmptyArrays: true } },
          {
            $facet: {
              byDesignation: [
                { $group: { _id: '$designation', count: { $sum: 1 } } },
                { $project: { designation: '$_id', count: 1, _id: 0 } },
                { $sort: { count: -1 } },
                { $limit: 10 },
              ],
              bySubject: [
                { $unwind: { path: '$subjects', preserveNullAndEmptyArrays: true } },
                { $group: { _id: '$subjects', count: { $sum: 1 } } },
                {
                  $lookup: {
                    from: 'subjects',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'subject',
                  },
                },
                { $unwind: { path: '$subject', preserveNullAndEmptyArrays: true } },
                { $project: { name: '$subject.name', count: 1 } },
                { $sort: { count: -1 } },
                { $limit: 10 },
              ],
            },
          },
        ],
        as: 'teacherDistribution',
      },
    },

    // ========== RECENT ACTIVITIES ==========
    {
      $lookup: {
        from: 'attendances',
        let: { schoolId: schoolId, start: startDate, end: endDate },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$schoolId', new mongoose.Types.ObjectId(schoolId)] },
                  { $gte: ['$createdAt', startDate] },
                  { $lte: ['$createdAt', endDate] },
                ],
              },
            },
          },
          { $sort: { createdAt: -1 } },
          { $limit: 5 },
          {
            $project: {
              _id: 1,
              type: { $literal: 'attendance' },
              description: {
                $concat: [
                  'Attendance marked for ',
                  { $ifNull: [{ $toString: '$classId' }, 'Unknown Class'] },
                ],
              },
              time: '$createdAt',
              user: '$markedBy',
            },
          },
        ],
        as: 'attendanceActivities',
      },
    },
    {
      $lookup: {
        from: 'enrollments',
        let: { schoolId: schoolId, start: startDate, end: endDate },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$schoolId', new mongoose.Types.ObjectId(schoolId)] },
                  { $gte: ['$createdAt', startDate] },
                  { $lte: ['$createdAt', endDate] },
                ],
              },
            },
          },
          { $sort: { createdAt: -1 } },
          { $limit: 5 },
          {
            $project: {
              _id: 1,
              type: { $literal: 'enrollment' },
              description: {
                $concat: ['New enrollment for student ', { $toString: '$studentId' }],
              },
              time: '$createdAt',
              user: '$enrolledBy',
            },
          },
        ],
        as: 'enrollmentActivities',
      },
    },
    {
      $addFields: {
        recentActivities: {
          $concatArrays: ['$attendanceActivities', '$enrollmentActivities'],
        },
      },
    },
    {
      $addFields: {
        recentActivities: {
          $slice: [{ $sortArray: { input: '$recentActivities', sortBy: { time: -1 } } }, 5],
        },
      },
    },

    // ========== SUMMARY KPIs ==========
    {
      $lookup: {
        from: 'users',
        pipeline: [
          {
            $match: {
              school_id: new mongoose.Types.ObjectId(schoolId),
              status: 'active',
            },
          },
          {
            $group: {
              _id: '$roleId',
              count: { $sum: 1 },
            },
          },
          {
            $lookup: {
              from: 'roles',
              localField: '_id',
              foreignField: '_id',
              as: 'role',
            },
          },
          { $unwind: '$role' },
          {
            $group: {
              _id: null,
              totalStudents: { $sum: { $cond: [{ $eq: ['$role.name', 'STUDENT'] }, '$count', 0] } },
              totalTeachers: { $sum: { $cond: [{ $eq: ['$role.name', 'TEACHER'] }, '$count', 0] } },
              totalParents: { $sum: { $cond: [{ $eq: ['$role.name', 'PARENT'] }, '$count', 0] } },
              totalStaff: { $sum: { $cond: [{ $eq: ['$role.name', 'STAFF'] }, '$count', 0] } },
            },
          },
        ],
        as: 'userSummary',
      },
    },

    // Final projection
    {
      $project: {
        _id: 0,
        timestamp: new Date(),
        range,
        startDate,
        endDate,
        summary: { $arrayElemAt: ['$userSummary', 0] },
        attendance: { $arrayElemAt: ['$attendanceAnalytics', 0] },
        teacherAttendance: {
          byDate: '$teacherAttendanceByDate',
          totalTeachers: { $size: { $ifNull: ['$allTeachers', []] } },
        },
        enrollment: { $arrayElemAt: ['$enrollmentAnalytics', 0] },
        studentDistribution: { $arrayElemAt: ['$studentDistribution', 0] },
        teacherDistribution: { $arrayElemAt: ['$teacherDistribution', 0] },
        recentActivities: 1,
      },
    },
  ]
}

// ---------- Formatter ----------
const formatAnalyticsResponse = (rawData, range, startDate, endDate) => {
  const timeLabels = getTimeLabels(range, startDate, endDate)

  const attendanceRaw = rawData?.attendance || {}
  const enrollmentRaw = rawData?.enrollment || {}
  const studentDist = rawData?.studentDistribution || {}
  const teacherDist = rawData?.teacherDistribution || {}
  const summary = rawData?.summary || {}

  // Teacher attendance processing
  const teacherAttendanceRaw = rawData?.teacherAttendance || {}
  const teacherAttendanceByDate = teacherAttendanceRaw.byDate || []
  const totalTeachers = teacherAttendanceRaw.totalTeachers || 0

  // Get holidays for this school to compute working days (we don't have them here, so we skip holiday exclusion for totalPossibleDays)
  // For simplicity, we'll compute working days excluding weekends only (holidays will affect only chart data).
  // If you need holiday exclusion for KPI, fetch holidays in the pipeline and pass them.
  const teacherWorkingDaysCount = getWorkingDaysCount(startDate, endDate, true, [])
  const teacherTotalPresentDays = teacherAttendanceByDate.reduce(
    (sum, day) => sum + (day.presentCount || 0),
    0
  )
  const teacherTotalPossibleDays = teacherWorkingDaysCount * totalTeachers

  const teacherAttendanceChart = {
    labels: timeLabels,
    data: mapDataToLabels(teacherAttendanceByDate, range, timeLabels, 'presentCount'),
  }

  // Student attendance
  const attendanceTrends = attendanceRaw?.trends || []
  const attendanceChart = {
    labels: timeLabels,
    data: mapDataToLabels(attendanceTrends, range, timeLabels, 'rate'),
  }

  // Enrollment
  const enrollmentTrends = enrollmentRaw?.trends || []
  const enrollmentChart = {
    labels: timeLabels,
    data: mapDataToLabels(enrollmentTrends, range, timeLabels, 'count'),
  }

  return {
    timestamp: rawData.timestamp,
    range,
    startDate,
    endDate,
    summary: {
      totalStudents: summary.totalStudents || 0,
      totalTeachers: summary.totalTeachers || 0,
      totalParents: summary.totalParents || 0,
      totalStaff: summary.totalStaff || 0,
      averageAttendance: attendanceRaw?.overview?.attendanceRate || 0,
      totalEnrollments: enrollmentRaw?.overview?.totalEnrollments || 0,
    },
    attendance: {
      kpi: {
        totalPresent: attendanceRaw?.overview?.totalPresent || 0,
        totalAbsent: attendanceRaw?.overview?.totalAbsent || 0,
        attendanceRate: attendanceRaw?.overview?.attendanceRate || 0,
      },
      chart: attendanceChart,
    },
    teacherAttendance: {
      kpi: {
        totalPresentDays: teacherTotalPresentDays,
        totalPossibleDays: teacherTotalPossibleDays,
        attendanceRate: teacherTotalPossibleDays
          ? ((teacherTotalPresentDays / teacherTotalPossibleDays) * 100).toFixed(1)
          : 0,
        workingDaysInRange: teacherWorkingDaysCount,
      },
      chart: teacherAttendanceChart,
    },
    enrollment: {
      kpi: {
        totalEnrollments: enrollmentRaw?.overview?.totalEnrollments || 0,
        promoted: enrollmentRaw?.overview?.promoted || 0,
        detained: enrollmentRaw?.overview?.detained || 0,
        transferred: enrollmentRaw?.overview?.transferred || 0,
      },
      chart: enrollmentChart,
    },
    studentDistribution: {
      byClass: studentDist.byClass || [],
      bySection: studentDist.bySection || [],
      byGender: studentDist.byGender || [],
    },
    teacherDistribution: {
      byDesignation: teacherDist.byDesignation || [],
      bySubject: teacherDist.bySubject || [],
    },
    recentActivities: (rawData.recentActivities || []).map((act) => ({
      _id: act._id,
      type: act.type,
      description: act.description,
      time: act.time,
      timeAgo: getTimeAgo(act.time),
    })),
  }
}

function getTimeAgo(date) {
  if (!date) return 'just now'
  const seconds = Math.floor((new Date() - new Date(date)) / 1000)
  if (isNaN(seconds)) return 'just now'
  const intervals = {
    year: 31536000,
    month: 2592000,
    week: 604800,
    day: 86400,
    hour: 3600,
    minute: 60,
    second: 1,
  }
  for (const [unit, secs] of Object.entries(intervals)) {
    const interval = Math.floor(seconds / secs)
    if (interval >= 1) return `${interval} ${unit}${interval === 1 ? '' : 's'} ago`
  }
  return 'just now'
}

const getTeacherDashboardPipeline = (schoolId, teacherId, startDate, endDate, groupFormat) => {
  const teacherObjectId = new mongoose.Types.ObjectId(teacherId)
  const schoolObjectId = new mongoose.Types.ObjectId(schoolId)

  return [
    {
      $match: {
        schoolId: schoolObjectId,
        classTeacherId: teacherObjectId,
      },
    },

    // ✅ STUDENTS
    {
      $lookup: {
        from: 'enrollments',
        let: { classId: '$classId', sectionId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$classId', '$$classId'] },
                  { $eq: ['$sectionId', '$$sectionId'] },
                  { $eq: ['$result', 'active'] },
                ],
              },
            },
          },
        ],
        as: 'students',
      },
    },

    // ✅ ASSIGNMENTS (COUNT + CHART)
    {
      $lookup: {
        from: 'assignments',
        pipeline: [
          {
            $match: {
              schoolId: schoolObjectId,
              uploadedBy: teacherObjectId,
              createdAt: { $gte: startDate, $lte: endDate },
            },
          },
          {
            $facet: {
              total: [{ $count: 'count' }],
              chart: [
                { $addFields: { group: groupFormat } },
                {
                  $group: {
                    _id: '$group',
                    count: { $sum: 1 },
                  },
                },
                { $sort: { _id: 1 } },
              ],
            },
          },
        ],
        as: 'assignmentData',
      },
    },

    // ✅ ATTENDANCE
    {
      $lookup: {
        from: 'attendances',
        pipeline: [
          {
            $match: {
              schoolId: schoolObjectId,
              teacherId: teacherObjectId,
              type: 'teacher',
              date: { $gte: startDate, $lte: endDate },
            },
          },
        ],
        as: 'attendanceRecords',
      },
    },

    // ✅ SUBJECTS
    {
      $lookup: {
        from: 'staffs',
        pipeline: [
          {
            $match: {
              user_id: teacherObjectId,
              school_id: schoolObjectId,
            },
          },
          {
            $project: {
              totalSubjects: {
                $size: { $ifNull: ['$subjects', []] },
              },
            },
          },
        ],
        as: 'subjectData',
      },
    },

    // ✅ FINAL
    {
      $addFields: {
        totalStudents: { $size: '$students' },

        totalAssignments: {
          $ifNull: [{ $arrayElemAt: ['$assignmentData.total.count', 0] }, 0],
        },

        chartData: {
          $ifNull: [{ $arrayElemAt: ['$assignmentData.chart', 0] }, []],
        },

        presentDays: { $size: '$attendanceRecords' },

        totalSubjects: {
          $ifNull: [{ $arrayElemAt: ['$subjectData.totalSubjects', 0] }, 0],
        },
      },
    },

    {
      $group: {
        _id: null,
        totalStudents: { $sum: '$totalStudents' },
        totalAssignments: { $sum: '$totalAssignments' },
        presentDays: { $first: '$presentDays' },
        totalSubjects: { $first: '$totalSubjects' },
        chartData: { $first: '$chartData' },
      },
    },

    {
      $project: { _id: 0 },
    },
  ]
}

module.exports = {
  getDateRange,
  getTimeLabels,
  getGroupFormat,
  mapDataToLabels,
  buildAnalyticsPipeline,
  formatAnalyticsResponse,
  getTeacherDashboardPipeline,
}
