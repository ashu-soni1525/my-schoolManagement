const asyncHandler = require('../../utils/asyncHandler')
const attendanceService = require('./attendance.service')
const { AppError } = require('../../utils/AppError')
const { canMarkStudentAttendance } = require('../../acf/attendance')

module.exports = {
  markStudentAttendance: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const userId = req.user.id

    const allowed = await canMarkStudentAttendance(req.user, schoolId)
    if (!allowed) {
      throw new AppError(
        403,
        'You are not authorized to mark attendance. Teachers must check in first.'
      )
    }

    const result = await attendanceService.markStudentAttendance(req.body, schoolId, userId)

    res.status(200).json({ status: 200, message: 'Attendance marked', data: result })
  }),

  getStudentAttendance: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const { studentId, startDate, endDate } = req.query
    if (!studentId) throw new AppError(400, 'studentId required')
    const result = await attendanceService.getStudentAttendance(
      schoolId,
      studentId,
      startDate,
      endDate
    )
    res.status(200).json({ status: 200, data: result })
  }),

  getClassAttendance: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const { classId, sectionId, date, periodId } = req.query

    if (!classId || !sectionId) {
      throw new AppError(400, 'classId and sectionId are required')
    }

    const result = await attendanceService.getClassAttendance(
      schoolId,
      classId,
      sectionId,
      date,
      periodId
    )

    res.status(200).json({ status: 200, data: result })
  }),

  // Teacher attendance
  teacherCheckIn: asyncHandler(async (req, res) => {
    const result = await attendanceService.teacherCheckIn(req.user.id, req.user.school_id)
    res.status(200).json({ status: 200, message: 'Checked in', data: result })
  }),

  teacherCheckOut: asyncHandler(async (req, res) => {
    const result = await attendanceService.teacherCheckOut(req.user.id, req.user.school_id)
    res.status(200).json({ status: 200, message: 'Checked out', data: result })
  }),

  getTeacherAttendance: asyncHandler(async (req, res) => {
    const { teacherId, startDate, endDate } = req.query
    const requesterUser = req.user
    const schoolId = req.user.school_id

    if (!teacherId) throw new AppError(400, 'teacherId is required')

    const attendance = await attendanceService.getTeacherAttendance(
      requesterUser,
      schoolId,
      teacherId,
      startDate,
      endDate
    )

    res.status(200).json({
      status: 200,
      data: attendance,
    })
  }),
}
