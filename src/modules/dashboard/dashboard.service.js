const Section = require('../class/section.model')
const { getTeacherDashboardPipeline } = require('./dashboard.helper')
module.exports = {
  // getTeacherDashboard: async (teacherId, schoolId, month, year) => {
  //   const startDate = new Date(year, month - 1, 1)
  //   const endDate = new Date(year, month, 0)

  //   const pipeline = getTeacherDashboardPipeline(
  //     schoolId,
  //     teacherId,
  //     startDate,
  //     endDate
  //   )

  //   const result = await Section.aggregate(pipeline)

  //   const data = result[0] || {
  //     totalStudents: 0,
  //     totalAssignments: 0,
  //     presentDays: 0,
  //     totalSubjects: 0,
  //     assignmentChartData: [] // ✅ IMPORTANT
  //   }

  //   const totalDays = endDate.getDate()
  //   const absentDays = totalDays - data.presentDays
  // const attendancePercentage =
  //     totalDays > 0
  //       ? ((data.presentDays / totalDays) * 100).toFixed(2)
  //       : 0
  //   // =========================
  //   // ✅ BUILD WEEKLY CHART
  //   // =========================
  //   const weekLabels = ['Week 1', 'Week 2', 'Week 3', 'Week 4']
  //   const weekData = [0, 0, 0, 0]

  //   data.assignmentChartData.forEach(item => {
  //     const index = item._id - 1
  //     if (index >= 0 && index < 4) {
  //       weekData[index] = item.count
  //     }
  //   })

  //   // =========================
  //   // ✅ FINAL RESPONSE
  //   // =========================
  //   return {
  //     attendance: {
  //       month,
  //       year,
  //       presentDays: data.presentDays,
  //       absentDays,
  //         attendancePercentage: Number(attendancePercentage)
  //     },

  //     students: {
  //       totalStudents: data.totalStudents,
  //     },

  //     assignments: {
  //       month,
  //       year,
  //       totalAssignments: data.totalAssignments,
  //     },

  //     subjects: {
  //       totalSubjects: data.totalSubjects || 0
  //     },

  //     charts: { // ✅ NEW SECTION
  //       assignments: {
  //         labels: weekLabels,
  //         data: weekData
  //       },
  //       attendance: {
  //         labels: ['Present', 'Absent'],
  //         data: [data.presentDays, absentDays]
  //       }
  //     }
  //   }
  // },

  getTeacherDashboard: async (teacherId, schoolId, filter) => {
    const { type, startDate, endDate } = filter

    let start, end, groupFormat
    const now = new Date()

    // =========================
    // ✅ AUTO CURRENT RANGE
    // =========================
    if (type === 'week') {
      const day = now.getDay()
      const diff = now.getDate() - day + (day === 0 ? -6 : 1)

      start = new Date(now.setDate(diff))
      start.setHours(0, 0, 0, 0)

      end = new Date(start)
      end.setDate(start.getDate() + 6)
      end.setHours(23, 59, 59, 999)

      groupFormat = { $dayOfWeek: '$createdAt' }
    } else if (type === 'month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1)
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0)

      groupFormat = {
        $ceil: {
          $divide: [{ $dayOfMonth: '$createdAt' }, 7],
        },
      }
    } else if (type === 'year') {
      start = new Date(now.getFullYear(), 0, 1)
      end = new Date(now.getFullYear(), 11, 31)

      groupFormat = { $month: '$createdAt' }
    } else if (type === 'custom') {
      if (!startDate || !endDate) {
        throw new Error('startDate and endDate required for custom filter')
      }

      start = new Date(startDate)
      end = new Date(endDate)

      groupFormat = { $dayOfMonth: '$createdAt' }
    }

    // =========================
    // ✅ PIPELINE
    // =========================
    const pipeline = getTeacherDashboardPipeline(schoolId, teacherId, start, end, groupFormat)

    const result = await Section.aggregate(pipeline)

    const data = result[0] || {
      totalStudents: 0,
      totalAssignments: 0,
      presentDays: 0,
      totalSubjects: 0,
      chartData: [],
    }

    // =========================
    // ✅ ATTENDANCE %
    // =========================
    const totalDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1

    const absentDays = totalDays - data.presentDays

    const attendancePercentage =
      totalDays > 0 ? ((data.presentDays / totalDays) * 100).toFixed(2) : 0

    // =========================
    // ✅ LABELS FIX (IMPORTANT)
    // =========================
    const labels = []
    const values = []

    data.chartData.forEach((item) => {
      if (type === 'week') labels.push(`Day ${item._id}`)
      else if (type === 'month') labels.push(`Week ${item._id}`)
      else if (type === 'year') labels.push(`Month ${item._id}`)
      else labels.push(`Date ${item._id}`)

      values.push(item.count)
    })

    return {
      attendance: {
        presentDays: data.presentDays,
        absentDays,
        attendancePercentage,
      },

      students: {
        totalStudents: data.totalStudents,
      },

      assignments: {
        totalAssignments: data.totalAssignments,
      },

      subjects: {
        totalSubjects: data.totalSubjects,
      },

      charts: {
        assignments: {
          labels,
          data: values,
        },
        attendance: {
          labels: ['Present', 'Absent'],
          data: [data.presentDays, absentDays],
        },
      },
    }
  },
}
