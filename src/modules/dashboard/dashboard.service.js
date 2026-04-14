const Section = require('../class/section.model')
const { getTeacherDashboardPipeline } = require('./dashboard.helper')
const { buildAnalyticsPipeline, formatAnalyticsResponse } = require('./dashboard.helper')

const mongoose = require('mongoose')
const { AppError } = require('../../utils/AppError')
const User = require('../user/user.model')
const StudentDetails = require('../student/studentDetails.model')
const Enrollment = require('../student/enrollment.model')
const AcademicSession = require('../academic_session/academic_session.model')
const Attendance = require('../attendance/attendance.model')
const Assignment = require('../assignment/assignment.model')
const Submission = require('../assignment/submission.model')
const Timetable = require('../timetable/timetable.model')
const examWorkflowService = require('../exam/exam.workflow.service')
const Parent = require('../parent/parent.model')

const dayLabels = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const dayKeys = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

const getTodayBounds = () => {
  const start = new Date()
  start.setHours(0, 0, 0, 0)

  const end = new Date(start)
  end.setDate(end.getDate() + 1)

  return { start, end }
}

const resolveActiveEnrollment = async ({
  schoolObjectId,
  userObjectId,
  studentDetailId,
  sessionId,
}) => {
  const enrollmentFilter = {
    schoolId: schoolObjectId,
    result: 'active',
    studentId: { $in: [userObjectId, studentDetailId] },
  }

  if (sessionId) {
    enrollmentFilter.sessionId = sessionId
  }

  const enrollment = await Enrollment.findOne(enrollmentFilter)
    .sort({ createdAt: -1 })
    .populate('classId', 'name subjects')
    .populate('sectionId', 'name classTeacherId')
    .populate('sessionId', 'academicSession startDate endDate')
    .lean()

  return enrollment
}

const getAttendanceOverview = async ({
  schoolObjectId,
  userObjectId,
  studentDetailId,
  sessionRange,
}) => {
  const attendanceMatch = {
    schoolId: schoolObjectId,
    type: 'student',
  }

  if (sessionRange?.startDate && sessionRange?.endDate) {
    attendanceMatch.date = {
      $gte: new Date(sessionRange.startDate),
      $lte: new Date(sessionRange.endDate),
    }
  }

  const attendanceRows = await Attendance.aggregate([
    { $match: attendanceMatch },
    { $unwind: '$studentEntries' },
    {
      $match: {
        'studentEntries.studentId': { $in: [userObjectId, studentDetailId] },
      },
    },
    {
      $project: {
        date: 1,
        classId: 1,
        sectionId: 1,
        periodId: 1,
        status: '$studentEntries.status',
        remarks: '$studentEntries.remarks',
        markedAt: '$studentEntries.markedAt',
      },
    },
    { $sort: { date: -1, markedAt: -1 } },
  ])

  const summary = {
    totalRecords: 0,
    present: 0,
    absent: 0,
    late: 0,
    halfDay: 0,
    holiday: 0,
    attendancePercentage: 0,
  }

  for (const row of attendanceRows) {
    if (row.status === 'holiday') {
      summary.holiday += 1
      continue
    }

    summary.totalRecords += 1

    if (row.status === 'present') summary.present += 1
    if (row.status === 'absent') summary.absent += 1
    if (row.status === 'late') summary.late += 1
    if (row.status === 'half-day') summary.halfDay += 1
  }

  const positiveCount = summary.present + summary.late + summary.halfDay
  summary.attendancePercentage =
    summary.totalRecords > 0 ? Number(((positiveCount / summary.totalRecords) * 100).toFixed(2)) : 0

  const { start: todayStart, end: todayEnd } = getTodayBounds()
  const todayRecords = attendanceRows.filter((row) => {
    const rowDate = new Date(row.date)
    return rowDate >= todayStart && rowDate < todayEnd
  })

  return {
    summary,
    today: {
      marked: todayRecords.length > 0,
      totalEntries: todayRecords.length,
      latestStatus: todayRecords[0]?.status || null,
      statuses: todayRecords.map((row) => ({
        status: row.status,
        markedAt: row.markedAt || null,
        remarks: row.remarks || '',
        periodId: row.periodId || null,
      })),
    },
    recent: attendanceRows.slice(0, 7).map((row) => ({
      date: row.date,
      status: row.status,
      markedAt: row.markedAt || null,
      remarks: row.remarks || '',
      periodId: row.periodId || null,
    })),
  }
}

const getAssignmentOverview = async ({ schoolObjectId, classId, sectionId, userObjectId }) => {
  const assignments = await Assignment.find({
    schoolId: schoolObjectId,
    classId,
    sectionId,
  })
    .populate('subjectId', 'name')
    .sort({ dueDate: 1, createdAt: -1 })
    .lean()

  if (!assignments.length) {
    return {
      summary: {
        total: 0,
        submitted: 0,
        pending: 0,
        overdue: 0,
      },
      upcoming: [],
    }
  }

  const submissions = await Submission.find({
    schoolId: schoolObjectId,
    studentId: userObjectId,
    assignmentId: { $in: assignments.map((assignment) => assignment._id) },
  })
    .select('assignmentId submittedAt reviewStatus')
    .lean()

  const submissionMap = new Map(
    submissions.map((submission) => [submission.assignmentId.toString(), submission])
  )

  const now = new Date()
  let submittedCount = 0
  let pendingCount = 0
  let overdueCount = 0

  const upcomingAssignments = []

  for (const assignment of assignments) {
    const assignmentId = assignment._id.toString()
    const submission = submissionMap.get(assignmentId)
    const isSubmitted = Boolean(submission)

    if (isSubmitted) {
      submittedCount += 1
    } else {
      pendingCount += 1
      if (assignment.dueDate && new Date(assignment.dueDate) < now) {
        overdueCount += 1
      }
    }

    if (!isSubmitted && upcomingAssignments.length < 5) {
      upcomingAssignments.push({
        id: assignment._id,
        title: assignment.title,
        dueDate: assignment.dueDate,
        subject: assignment.subjectId
          ? {
              id: assignment.subjectId._id,
              name: assignment.subjectId.name,
            }
          : null,
        status: assignment.status,
      })
    }
  }

  return {
    summary: {
      total: assignments.length,
      submitted: submittedCount,
      pending: pendingCount,
      overdue: overdueCount,
    },
    upcoming: upcomingAssignments,
  }
}

const getTodayClasses = async ({ schoolObjectId, sessionId, classId, sectionId }) => {
  let timetable = null

  if (sessionId) {
    timetable = await Timetable.findOne({
      schoolId: schoolObjectId,
      academicSessionId: sessionId,
      classId,
      sectionId,
    })
      .populate('entries.periodId', 'name startTime endTime order isBreak')
      .populate('entries.subjectId', 'name')
      .populate('entries.teacherId', 'name')
      .lean()
  }

  if (!timetable) {
    timetable = await Timetable.findOne({
      schoolId: schoolObjectId,
      classId,
      sectionId,
    })
      .sort({ createdAt: -1 })
      .populate('entries.periodId', 'name startTime endTime order isBreak')
      .populate('entries.subjectId', 'name')
      .populate('entries.teacherId', 'name')
      .lean()
  }

  if (!timetable) {
    return []
  }

  let todayKey = dayKeys[new Date().getDay()]

  todayKey = todayKey[0].toUpperCase() + todayKey.slice(1)
  return (timetable.entries || [])
    .filter((entry) => entry.day === todayKey)
    .sort((first, second) => (first.periodId?.order || 0) - (second.periodId?.order || 0))
    .map((entry) => ({
      day: todayKey,
      period: entry.periodId
        ? {
            id: entry.periodId._id,
            name: entry.periodId.name,
            startTime: entry.periodId.startTime,
            endTime: entry.periodId.endTime,
            order: entry.periodId.order,
            isBreak: entry.periodId.isBreak,
          }
        : null,
      subject: entry.subjectId
        ? {
            id: entry.subjectId._id,
            name: entry.subjectId.name,
          }
        : null,
      teacher: entry.teacherId
        ? {
            id: entry.teacherId._id,
            name: entry.teacherId.name,
          }
        : null,
    }))
}

const getExamOverview = async ({ schoolId, userId }) => {
  const examBundle = await examWorkflowService.getStudentOwnResults({ schoolId, userId })
  const examItems = (examBundle.exams || []).map((exam) => ({
    examId: exam.exam_id,
    examName: exam.exam_name,
    examStatus: exam.exam_status,
    startDate: exam.start_date,
    endDate: exam.end_date,
    subjects: (exam.subjects || []).map((subject) => ({
      subjectId: subject.subject_id,
      subjectName: subject.subject_name,
      marksObtained: subject.marks_obtained,
      maxMarks: subject.max_marks,
      passMarks: subject.pass_marks,
      isPassed: subject.is_passed,
    })),
    totalObtained: exam.total_obtained,
    totalMax: exam.total_max,
    percentage: exam.percentage,
    grade: exam.grade,
    resultStatus: exam.result_status,
  }))

  const summary = {
    total: examItems.length,
    passed: 0,
    failed: 0,
    averagePercentage: 0,
  }

  let totalPercentage = 0

  for (const exam of examItems) {
    if (exam.resultStatus === 'pass') summary.passed += 1
    if (exam.resultStatus === 'fail') summary.failed += 1

    if (typeof exam.percentage === 'number') {
      totalPercentage += exam.percentage
    }
  }

  if (examItems.length > 0) {
    summary.averagePercentage = Number((totalPercentage / examItems.length).toFixed(2))
  }

  return {
    summary,
    latest: examItems[0] || null,
    items: examItems,
  }
}

module.exports = {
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
  getStudentDashboard: async ({ userId, schoolId }) => {
    if (!userId || !schoolId) {
      throw new AppError(400, 'User and school context are required')
    }

    if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid user or school id')
    }

    const userObjectId = new mongoose.Types.ObjectId(userId)
    const schoolObjectId = new mongoose.Types.ObjectId(schoolId)

    const [studentUser, studentDetail, activeSession] = await Promise.all([
      User.findOne({ _id: userObjectId, school_id: schoolObjectId, status: 'active' })
        .select('_id name email phone')
        .lean(),
      StudentDetails.findOne({
        userId: userObjectId,
        schoolId: schoolObjectId,
        isActive: true,
      })
        .select('_id userId firstName lastName admissionNumber dob gender address avatarUrl')
        .lean(),
      AcademicSession.findOne({ schoolId: schoolObjectId, status: 'active' })
        .select('_id academicSession startDate endDate')
        .lean(),
    ])

    if (!studentUser) {
      throw new AppError(404, 'Active student user not found')
    }

    if (!studentDetail) {
      throw new AppError(404, 'Student profile not found')
    }

    const enrollment =
      (await resolveActiveEnrollment({
        schoolObjectId,
        userObjectId,
        studentDetailId: studentDetail._id,
        sessionId: activeSession?._id,
      })) ||
      (await resolveActiveEnrollment({
        schoolObjectId,
        userObjectId,
        studentDetailId: studentDetail._id,
      }))

    if (!enrollment) {
      throw new AppError(404, 'Active enrollment not found for student')
    }

    const [attendanceOverview, assignmentOverview, todayClasses, examOverview] = await Promise.all([
      getAttendanceOverview({
        schoolObjectId,
        userObjectId,
        studentDetailId: studentDetail._id,
        sessionRange: activeSession,
      }),
      getAssignmentOverview({
        schoolObjectId,
        classId: enrollment.classId?._id || enrollment.classId,
        sectionId: enrollment.sectionId?._id || enrollment.sectionId,
        userObjectId,
      }),
      getTodayClasses({
        schoolObjectId,
        sessionId: activeSession?._id || enrollment.sessionId?._id || null,
        classId: enrollment.classId?._id || enrollment.classId,
        sectionId: enrollment.sectionId?._id || enrollment.sectionId,
      }),
      getExamOverview({
        schoolId: schoolObjectId,
        userId: userObjectId,
      }),
    ])

    const todayKey = dayKeys[new Date().getDay()]
    const todayLabel = dayLabels[new Date().getDay()]

    return {
      student: {
        id: studentDetail._id,
        userId: studentUser._id,
        name: studentUser.name || `${studentDetail.firstName} ${studentDetail.lastName}`.trim(),
        firstName: studentDetail.firstName,
        lastName: studentDetail.lastName,
        admissionNumber: studentDetail.admissionNumber,
        dob: studentDetail.dob,
        gender: studentDetail.gender,
        avatarUrl: studentDetail.avatarUrl || null,
        contact: {
          email: studentUser.email || null,
          phone: studentUser.phone || null,
          address: studentDetail.address || null,
        },
      },
      academic: {
        activeSession: activeSession
          ? {
              id: activeSession._id,
              name: activeSession.academicSession,
              startDate: activeSession.startDate,
              endDate: activeSession.endDate,
            }
          : null,
        class: enrollment.classId
          ? {
              id: enrollment.classId._id || enrollment.classId,
              name: enrollment.classId.name || null,
            }
          : null,
        section: enrollment.sectionId
          ? {
              id: enrollment.sectionId._id || enrollment.sectionId,
              name: enrollment.sectionId.name || null,
            }
          : null,
        rollNumber: enrollment.rollNumber || null,
      },
      summary: {
        totalSubjects: enrollment.classId?.subjects?.length || 0,
        attendancePercentage: attendanceOverview.summary.attendancePercentage,
        totalAssignments: assignmentOverview.summary.total,
        pendingAssignments: assignmentOverview.summary.pending,
        submittedAssignments: assignmentOverview.summary.submitted,
        overdueAssignments: assignmentOverview.summary.overdue,
        totalExams: examOverview.summary.total,
        passedExams: examOverview.summary.passed,
        failedExams: examOverview.summary.failed,
        averageExamPercentage: examOverview.summary.averagePercentage,
        todayClassesCount: todayClasses.length,
      },
      attendance: attendanceOverview,
      assignments: assignmentOverview,
      exams: examOverview,
      todayClasses: {
        day: todayKey,
        dayLabel: todayLabel,
        classes: todayClasses,
      },
    }
  },

  getParentDashboardService: async ({ userId, schoolId }) => {
    const parent = await Parent.findOne({ userId, schoolId }).lean()
    if (!parent) throw new AppError(404, 'Parent not found')

    const studentIds = parent.children.map((c) => c.studentId)

    const today = new Date().toLocaleString('en-US', { weekday: 'long' })

    const pipeline = [
      {
        $match: {
          userId: { $in: studentIds },
          schoolId: new mongoose.Types.ObjectId(schoolId),
        },
      },

      // 👤 USER
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: '$user' },

      // 🎓 ENROLLMENT
      {
        $lookup: {
          from: 'enrollments',
          localField: '_id',
          foreignField: 'studentId',
          as: 'enrollment',
        },
      },
      { $unwind: '$enrollment' },

      // 🏫 CLASS
      {
        $lookup: {
          from: 'classes',
          localField: 'enrollment.classId',
          foreignField: '_id',
          as: 'class',
        },
      },
      { $unwind: '$class' },

      // ================= 📊 ATTENDANCE =================
      {
        $lookup: {
          from: 'attendances',
          let: { studentId: '$_id' },
          pipeline: [
            { $unwind: '$studentEntries' },
            {
              $match: {
                $expr: {
                  $eq: ['$studentEntries.studentId', '$$studentId'],
                },
              },
            },
            {
              $project: {
                date: 1,
                status: '$studentEntries.status',
                remarks: '$studentEntries.remarks',
                markedAt: '$studentEntries.markedAt',
              },
            },
            { $sort: { date: -1 } },
          ],
          as: 'attendance',
        },
      },

      // ================= 📚 ASSIGNMENTS =================
      {
        $lookup: {
          from: 'assignments',
          let: {
            classId: '$enrollment.classId',
            sectionId: '$enrollment.sectionId',
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$classId', '$$classId'] },
                    { $eq: ['$sectionId', '$$sectionId'] },
                  ],
                },
              },
            },
          ],
          as: 'assignments',
        },
      },

      // ================= 📝 SUBMISSIONS =================
      {
        $lookup: {
          from: 'submissions',
          localField: 'userId',
          foreignField: 'studentId',
          as: 'submissions',
        },
      },

      // ================= 💰 FEES =================
      {
        $lookup: {
          from: 'studentpayments',
          localField: '_id',
          foreignField: 'studentId',
          as: 'payments',
        },
      },

      // ================= 📝 EXAM RESULTS =================
      {
        $lookup: {
          from: 'examresults',
          localField: 'userId',
          foreignField: 'studentId',
          as: 'examResults',
        },
      },

      // ================= 📝 EXAM MARKS =================
      {
        $lookup: {
          from: 'exammarks',
          localField: 'userId',
          foreignField: 'studentId',
          as: 'examMarks',
        },
      },

      // ================= 📝 EXAMS =================
      {
        $lookup: {
          from: 'exams',
          localField: 'examResults.examId',
          foreignField: '_id',
          as: 'examInfo',
        },
      },

      // ================= 📝 EXAM SUBJECTS =================
      {
        $lookup: {
          from: 'examsubjects',
          localField: 'examMarks.subjectId',
          foreignField: 'subjectId',
          as: 'examSubjects',
        },
      },

      // ================= 🕒 TODAY CLASSES =================
      {
        $lookup: {
          from: 'timetables',
          let: {
            classId: '$enrollment.classId',
            sectionId: '$enrollment.sectionId',
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$classId', '$$classId'] },
                    { $eq: ['$sectionId', '$$sectionId'] },
                  ],
                },
              },
            },
            { $unwind: '$entries' },
            {
              $match: {
                $expr: { $eq: ['$entries.day', today] },
              },
            },
          ],
          as: 'todayClasses',
        },
      },

      // ================= 🔥 CALCULATIONS =================
      {
        $addFields: {
          present: {
            $size: {
              $filter: {
                input: '$attendance',
                as: 'a',
                cond: { $eq: ['$$a.status', 'present'] },
              },
            },
          },

          totalAttendance: { $size: '$attendance' },

          attendancePercentage: {
            $cond: [
              { $eq: [{ $size: '$attendance' }, 0] },
              0,
              {
                $multiply: [
                  {
                    $divide: [
                      {
                        $size: {
                          $filter: {
                            input: '$attendance',
                            as: 'a',
                            cond: { $eq: ['$$a.status', 'present'] },
                          },
                        },
                      },
                      { $size: '$attendance' },
                    ],
                  },
                  100,
                ],
              },
            ],
          },

          totalAssignments: { $size: '$assignments' },

          submittedAssignments: {
            $size: '$submissions',
          },

          pendingAssignments: {
            $subtract: [{ $size: '$assignments' }, { $size: '$submissions' }],
          },

          totalPaid: {
            $sum: {
              $map: {
                input: '$payments',
                as: 'p',
                in: {
                  $cond: [{ $eq: ['$$p.status', 'SUCCESS'] }, '$$p.amount', 0],
                },
              },
            },
          },
        },
      },

      // ================= 📦 FINAL =================
      {
        $project: {
          _id: 0,

          student: {
            id: '$userId',
            name: '$user.name',
            class: '$class.name',
            rollNumber: '$enrollment.rollNumber',
          },

          summary: {
            attendancePercentage: {
              $round: ['$attendancePercentage', 2],
            },
            totalAssignments: '$totalAssignments',
            pendingAssignments: '$pendingAssignments',
            totalExams: { $size: '$examResults' },
          },

          attendance: {
            recent: { $slice: ['$attendance', 7] },
          },

          assignments: '$assignments',

          exams: {
            results: '$examResults',
            marks: '$examMarks',
            examInfo: '$examInfo',
          },

          todayClasses: '$todayClasses',

          fees: {
            totalPaid: '$totalPaid',
          },
        },
      },
    ]

    const children = await StudentDetails.aggregate(pipeline)

    return {
      parent: {
        id: parent.userId,
      },
      children,
    }
  },

  getAdminAnalytics: async (schoolId, range, startDate, endDate, classId, sectionId) => {
    const pipeline = buildAnalyticsPipeline(schoolId, range, startDate, endDate, classId, sectionId)

    const [result] = await mongoose.connection.db
      .collection('users')
      .aggregate(pipeline, { allowDiskUse: true })
      .toArray()

    if (!result) {
      return formatAnalyticsResponse({}, range, startDate, endDate)
    }

    return formatAnalyticsResponse(result, range, startDate, endDate)
  },
}
