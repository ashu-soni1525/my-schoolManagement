const Attendance = require('./attendance.model')
const { AppError } = require('../../utils/AppError')
const StudentDetails = require('../student/studentDetails.model')
const User = require('../user/user.model')
const Holiday = require('../holidays/holiday.model')
const Role = require('../user/role.model')
const AcademicSession = require('../academic_session/academic_session.model')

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

    const { classId, sectionId, teacherId, studentEntries, isHolidayOverride = false } = data

    // ─── Validation ──────────────────────────────────────────
    if (!classId || !sectionId || !studentEntries || !studentEntries.length) {
      throw new AppError(400, 'classId, sectionId, and studentEntries are required')
    }
    if (!teacherId) {
      throw new AppError(400, 'teacherId is required')
    }

    // Validate teacher
    const teacherRoleId = await getTeacherRoleId()
    const teacher = await User.findOne({
      _id: teacherId,
      school_id: schoolId,
      roleId: teacherRoleId,
      status: 'active',
    }).lean()
    if (!teacher) {
      throw new AppError(403, 'Teacher not found or not authorized in this school')
    }

    // ✅ Validate all students exist in this school (StudentDetails must exist)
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

    // Auto‑fetch active academic session
    const activeSession = await getActiveAcademicSession(schoolId, targetDate)
    const academicSessionId = activeSession._id

    // Check holiday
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
      markedBy: teacherId,
    })

    if (!attendance) {
      attendance = new Attendance({
        schoolId,
        type: 'student',
        date: targetDate,
        academicSessionId,
        classId,
        sectionId,
        markedBy: teacherId,
        studentEntries: [],
        isHolidayOverride,
      })
    }

    // Update or add entries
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
  teacherCheckIn: async (teacherId, schoolId, date, time) => {
    const holiday = await isHoliday(schoolId, date)
    if (holiday) throw new AppError(400, 'Cannot check in on a holiday')

    let attendance = await Attendance.findOne({
      schoolId,
      type: 'teacher',
      teacherId,
      date: new Date(date).setHours(0, 0, 0),
    })
    if (!attendance) {
      attendance = new Attendance({
        schoolId,
        type: 'teacher',
        date,
        academicSessionId: data.academicSessionId, // require from body
        teacherId,
        markedBy: teacherId,
      })
    }
    if (attendance.checkInTime) {
      throw new AppError(409, 'Already checked in today')
    }
    attendance.checkInTime = time || new Date()
    await attendance.save()
    return attendance
  },

  teacherCheckOut: async (teacherId, schoolId, date, time) => {
    const attendance = await Attendance.findOne({
      schoolId,
      type: 'teacher',
      teacherId,
      date: new Date(date).setHours(0, 0, 0),
    })
    if (!attendance) throw new AppError(404, 'No check-in found for today')
    if (attendance.checkOutTime) throw new AppError(409, 'Already checked out')
    attendance.checkOutTime = time || new Date()
    await attendance.save()
    return attendance
  },

  getTeacherAttendance: async (schoolId, teacherId, startDate, endDate) => {
    return await Attendance.find({
      schoolId,
      type: 'teacher',
      teacherId,
      date: { $gte: new Date(startDate), $lte: new Date(endDate) },
    }).sort({ date: 1 })
  },
}
