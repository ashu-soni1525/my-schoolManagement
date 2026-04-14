const Attendance = require('./attendance.model')
const { AppError } = require('../../utils/AppError')
const StudentDetails = require('../student/studentDetails.model')
const User = require('../user/user.model')
const Holiday = require('../holidays/holiday.model')
const Role = require('../user/role.model')
const Timetable = require('../timetable/timetable.model')
const AcademicSession = require('../academic_session/academic_session.model')
const { canAccessTeacherAttendance } = require('../../acf/teacher')
const Class = require('../class/class.model')
const Section = require('../class/section.model')
const { invalidateAnalytics } = require('../../config/redis')

// Helper: get all students in a class-section
const getStudentsInClassSection = async (schoolId, classId, sectionId, academicSessionId) => {
  const students = await StudentDetails.find({ schoolId, isActive: true }).populate({
    path: 'userId',
    match: { role: 'student' },
  })
  // Filter by enrollment in given class/section/session
  const Enrollment = require('../enrollment/enrollment.model')
  const enrollments = await Enrollment.find({
    schoolId,
    classId,
    sectionId,
    sessionId: academicSessionId,
    result: 'active',
  }).select('studentId')
  const studentIds = enrollments.map((e) => e.studentId)
  return students.filter((s) => studentIds.includes(s._id))
}

const isHoliday = async (schoolId, date, includeWeekends = true) => {
  const dayOfWeek = new Date(date).getDay()
  // Sunday = 0, Saturday = 6 – configure as needed
  if (includeWeekends && dayOfWeek === 0) return true // Sunday

  const holiday = await Holiday.findOne({
    schoolId,
    date: { $eq: new Date(date).setHours(0, 0, 0, 0) },
  })
  return !!holiday
}

const getActiveAcademicSession = async (schoolId, currentDate = new Date()) => {
  const session = await AcademicSession.findOne({
    schoolId,
    status: 'active',
    startDate: { $lte: currentDate },
    endDate: { $gte: currentDate },
  })
  if (!session) {
    throw new AppError(400, 'No active academic session found for the current date')
  }
  return session
}

let teacherRoleIdCache = null
const getTeacherRoleId = async () => {
  if (teacherRoleIdCache) return teacherRoleIdCache
  const role = await Role.findOne({ name: 'TEACHER' }).select('_id').lean()
  if (!role) throw new AppError(500, 'TEACHER role not found in system')
  teacherRoleIdCache = role._id
  return teacherRoleIdCache
}

module.exports = {
  markStudentAttendance: async (data, schoolId, markedBy) => {
    const attendanceDate = new Date()
    const targetDate = new Date(attendanceDate.setHours(0, 0, 0, 0))

    let { classId, sectionId, studentEntries, isHolidayOverride = false } = data

    if (!studentEntries || !studentEntries.length) {
      throw new AppError(400, 'studentEntries are required')
    }

    // Get active academic session
    const activeSession = await getActiveAcademicSession(schoolId, targetDate)
    const academicSessionId = activeSession._id

    // Validate teacher
    const teacherRoleId = await getTeacherRoleId()
    const teacher = await User.findOne({
      _id: markedBy,
      school_id: schoolId,
      roleId: teacherRoleId,
      status: 'active',
    }).lean()
    if (!teacher) throw new AppError(403, 'Teacher not found or not authorized')

    // ─── Auto‑resolve for class teacher ─────────────────────────
    if (!classId || !sectionId) {
      // Teacher is not providing class/section → must be class teacher
      const section = await Section.findOne({ schoolId, classTeacherId: markedBy })
      if (!section) {
        throw new AppError(
          400,
          'You are not a class teacher. Please provide classId and sectionId.'
        )
      }
      classId = section.classId
      sectionId = section._id

      // Verify timetable exists for this teacher in that section (optional but recommended)
      const timetableExists = await Timetable.findOne({
        schoolId,
        academicSessionId,
        classId,
        sectionId,
        'entries.teacherId': markedBy,
      })
      if (!timetableExists) {
        throw new AppError(403, 'You are not assigned to teach this section.')
      }
    } else {
      // Teacher provided class/section → verify through timetable
      const timetableExists = await Timetable.findOne({
        schoolId,
        academicSessionId,
        classId,
        sectionId,
        entries: { $elemMatch: { teacherId: markedBy } },
      })
      if (!timetableExists) {
        throw new AppError(403, 'You are not authorized to mark attendance for this class/section.')
      }
    }

    // Validate class & section exist
    const classDoc = await Class.findOne({ _id: classId, schoolId })
    if (!classDoc) throw new AppError(404, 'Class not found')
    const sectionDoc = await Section.findOne({ _id: sectionId, schoolId, classId })
    if (!sectionDoc) throw new AppError(404, 'Section not found or not linked to class')

    // Validate students belong to school
    const studentIds = studentEntries.map((entry) => entry.studentId)
    const existingStudents = await StudentDetails.find({
      userId: { $in: studentIds },
      schoolId,
    })
      .select('userId')
      .lean()
    const existingStudentIds = existingStudents.map((s) => s.userId.toString())
    const missingStudentIds = studentIds.filter((id) => !existingStudentIds.includes(id.toString()))
    if (missingStudentIds.length) {
      throw new AppError(400, `Student(s) not found: ${missingStudentIds.join(', ')}`)
    }

    // Holiday check
    const holiday = await isHoliday(schoolId, targetDate)
    if (holiday && !isHolidayOverride) {
      throw new AppError(400, 'Cannot mark attendance on a holiday. Use override if needed.')
    }

    // Find or create attendance record
    let attendance = await Attendance.findOne({
      schoolId,
      type: 'student',
      date: targetDate,
      academicSessionId,
      classId,
      sectionId,
      markedBy,
    })

    if (!attendance) {
      attendance = new Attendance({
        schoolId,
        type: 'student',
        date: targetDate,
        academicSessionId,
        classId,
        sectionId,
        markedBy,
        studentEntries: [],
        isHolidayOverride,
      })
    }

    for (const entry of studentEntries) {
      const existingIndex = attendance.studentEntries.findIndex(
        (e) => e.studentId.toString() === entry.studentId
      )
      if (existingIndex >= 0) {
        attendance.studentEntries[existingIndex].status = entry.status
        attendance.studentEntries[existingIndex].remarks = entry.remarks || ''
        attendance.studentEntries[existingIndex].markedAt = new Date()
      } else {
        attendance.studentEntries.push({
          studentId: entry.studentId,
          status: entry.status,
          remarks: entry.remarks || '',
        })
      }
    }

    await attendance.save()
    return attendance
  },

  getStudentAttendance: async (schoolId, studentId, startDate, endDate) => {
    let fromDate, toDate

    if (startDate && endDate) {
      fromDate = new Date(startDate)
      toDate = new Date(endDate)
    } else {
      const activeSession = await getActiveAcademicSession(schoolId)
      if (!activeSession) {
        throw new AppError(404, 'No active academic session found')
      }
      fromDate = activeSession.startDate
      toDate = activeSession.endDate
    }

    const attendance = await Attendance.find({
      schoolId,
      type: 'student',
      date: { $gte: fromDate, $lte: toDate },
      'studentEntries.studentId': studentId,
    })
      .populate('classId', 'name')
      .populate('sectionId', 'name')
      .sort({ date: 1 })

    const records = []
    let present = 0,
      absent = 0,
      late = 0,
      halfDay = 0,
      holiday = 0

    for (const record of attendance) {
      const studentEntry = record.studentEntries.find((e) => e.studentId.toString() === studentId)
      if (studentEntry) {
        const status = studentEntry.status
        records.push({
          date: record.date,
          class: record.classId,
          section: record.sectionId,
          status,
          remarks: studentEntry.remarks,
          markedAt: studentEntry.markedAt,
        })
        switch (status) {
          case 'present':
            present++
            break
          case 'absent':
            absent++
            break
          case 'late':
            late++
            break
          case 'half-day':
            halfDay++
            break
          case 'holiday':
            holiday++
            break
        }
      }
    }

    const totalClasses = records.length
    const attendancePercentage =
      totalClasses > 0 ? ((present / totalClasses) * 100).toFixed(2) : '0.00'

    return {
      summary: {
        totalClasses,
        present,
        absent,
        late,
        halfDay,
        holiday,
        attendancePercentage,
      },
      records,
    }
  },

  getClassAttendance: async (schoolId, classId, sectionId, date = null, periodId = null) => {
    if (date) {
      // Fetch attendance for a specific date (with optional periodId)
      const targetDate = new Date(date)
      targetDate.setHours(0, 0, 0, 0)
      const filter = { schoolId, type: 'student', classId, sectionId, date: targetDate }
      if (periodId) filter.periodId = periodId

      const attendance = await Attendance.findOne(filter)
        .populate('studentEntries.studentId', 'name')
        .lean()

      if (!attendance) {
        return { date: targetDate, classId, sectionId, students: [] }
      }

      const students = attendance.studentEntries.map((entry) => ({
        studentId: entry.studentId,
        name: `${entry.studentId.name}`.trim(),
        status: entry.status,
        remarks: entry.remarks,
        markedAt: entry.markedAt,
      }))

      return { date: targetDate, classId, sectionId, students }
    } else {
      // Fetch summary over the current active academic session
      const activeSession = await getActiveAcademicSession(schoolId)
      if (!activeSession) {
        throw new AppError(404, 'No active academic session found')
      }
      const { startDate, endDate } = activeSession

      // Get all attendance records for this class/section in the session
      const records = await Attendance.find({
        schoolId,
        type: 'student',
        classId,
        sectionId,
        date: { $gte: startDate, $lte: endDate },
      }).lean()

      // Aggregate per student
      const studentMap = new Map()
      for (const record of records) {
        for (const entry of record.studentEntries) {
          const studentIdStr = entry.studentId.toString()
          if (!studentMap.has(studentIdStr)) {
            studentMap.set(studentIdStr, {
              present: 0,
              absent: 0,
              late: 0,
              halfDay: 0,
              holiday: 0,
              total: 0,
            })
          }
          const stats = studentMap.get(studentIdStr)
          stats.total++
          switch (entry.status) {
            case 'present':
              stats.present++
              break
            case 'absent':
              stats.absent++
              break
            case 'late':
              stats.late++
              break
            case 'half-day':
              stats.halfDay++
              break
            case 'holiday':
              stats.holiday++
              break
          }
        }
      }

      // Fetch student details for all studentIds
      const studentIds = Array.from(studentMap.keys())
      const studentsDetails = await StudentDetails.find({ userId: { $in: studentIds }, schoolId })
        .select('userId firstName lastName admissionNumber')
        .lean()
      const studentDetailsMap = new Map(studentsDetails.map((s) => [s.userId.toString(), s]))

      const students = Array.from(studentMap.entries()).map(([studentId, stats]) => {
        const details = studentDetailsMap.get(studentId)
        return {
          studentId,
          name: details ? `${details.firstName} ${details.lastName}`.trim() : 'Unknown',
          ...stats,
          attendancePercentage:
            stats.total > 0 ? ((stats.present / stats.total) * 100).toFixed(2) : '0.00',
        }
      })

      return { session: activeSession, students }
    }
  },

  // ----- Teacher Attendance -----
  teacherCheckIn: async (teacherId, schoolId) => {
    // 1. Get current date (start of day) and current time
    const now = new Date()
    const currentDate = new Date(now)
    currentDate.setHours(0, 0, 0, 0)
    const currentTime = now

    // 2. Validate teacher exists and has TEACHER role
    const teacherRoleId = await getTeacherRoleId()
    const teacher = await User.findOne({
      _id: teacherId,
      roleId: teacherRoleId,
      status: 'active',
    }).lean()
    if (!teacher) throw new AppError(404, 'Active teacher not found')

    // 3. Check if today is a holiday
    const holiday = await isHoliday(schoolId, currentDate, true)
    if (holiday) throw new AppError(400, 'Cannot check in on a holiday')

    // 4. Get active academic session for today's date
    const activeSession = await getActiveAcademicSession(schoolId, currentDate)

    // 5. Find or create today's attendance record
    let attendance = await Attendance.findOne({
      schoolId,
      type: 'teacher',
      teacherId,
      date: currentDate,
    })

    if (!attendance) {
      attendance = new Attendance({
        schoolId,
        type: 'teacher',
        date: currentDate,
        academicSessionId: activeSession._id,
        teacherId,
        markedBy: teacherId,
      })
    }

    // 6. Prevent double check-in
    if (attendance.checkInTime) {
      throw new AppError(409, 'Already checked in today')
    }

    // 7. Set check-in time to current server time
    attendance.checkInTime = currentTime
    await attendance.save()

    await invalidateAnalytics(schoolId)

    return attendance
  },

  teacherCheckOut: async (teacherId, schoolId) => {
    // 1. Get current date (start of day)
    const now = new Date()
    const currentDate = new Date(now)
    currentDate.setHours(0, 0, 0, 0)
    const currentTime = now

    // 2. (Optional) Verify teacher exists
    const teacherRoleId = await getTeacherRoleId()
    const teacher = await User.findOne({
      _id: teacherId,
      roleId: teacherRoleId,
      status: 'active',
    }).lean()
    if (!teacher) throw new AppError(404, 'Active teacher not found')

    // 3. Find today's attendance record
    const attendance = await Attendance.findOne({
      schoolId,
      type: 'teacher',
      teacherId,
      date: currentDate,
    })

    if (!attendance) throw new AppError(404, 'No check-in found for today')

    // 4. Prevent double check-out
    if (attendance.checkOutTime) throw new AppError(409, 'Already checked out')

    // 5. Set check-out time to current server time
    attendance.checkOutTime = currentTime
    await attendance.save()

    return attendance
  },

  getTeacherAttendance: async (requesterUser, schoolId, teacherId, startDate, endDate) => {
    // 1. Access Control
    const hasAccess = await canAccessTeacherAttendance(requesterUser, schoolId, teacherId)
    if (!hasAccess) {
      throw new AppError(403, 'You are not authorized to view this teacher’s attendance')
    }

    let fromDate, toDate
    if (startDate && endDate) {
      fromDate = new Date(startDate)
      toDate = new Date(endDate)
      if (isNaN(fromDate.getTime()) || isNaN(toDate.getTime())) {
        throw new AppError(400, 'Invalid date format. Use YYYY-MM-DD')
      }
    } else {
      const activeSession = await getActiveAcademicSession(schoolId)
      fromDate = activeSession.startDate
      toDate = activeSession.endDate
    }

    // 3. Fetch attendance records
    const attendanceRecords = await Attendance.find({
      schoolId,
      type: 'teacher',
      teacherId,
      date: { $gte: fromDate, $lte: toDate },
    }).sort({ date: 1 })

    // 4. Process summary & records
    let present = 0,
      absent = 0,
      late = 0,
      halfDay = 0,
      holiday = 0
    const records = []

    for (const record of attendanceRecords) {
      let status = 'absent'
      if (record.checkInTime) {
        status = 'present'
        // Optional: add late logic based on school start time
      }
      // You can also check if the date was a holiday (if you have holiday data)

      records.push({
        date: record.date,
        checkInTime: record.checkInTime,
        checkOutTime: record.checkOutTime,
        status,
        remarks: record.remarks,
      })

      switch (status) {
        case 'present':
          present++
          break
        case 'absent':
          absent++
          break
        case 'late':
          late++
          break
        case 'half-day':
          halfDay++
          break
        case 'holiday':
          holiday++
          break
      }
    }

    const totalDays = records.length
    const attendancePercentage = totalDays > 0 ? ((present / totalDays) * 100).toFixed(2) : '0.00'

    return {
      summary: {
        totalDays,
        present,
        absent,
        late,
        halfDay,
        holiday,
        attendancePercentage,
      },
      records,
    }
  },
}
