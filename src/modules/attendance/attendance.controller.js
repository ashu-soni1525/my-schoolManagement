const asyncHandler = require('../../utils/asyncHandler')
const attendanceService = require('./attendance.service')
const { AppError } = require('../../utils/AppError')

module.exports = {
  // Student attendance
  markStudentAttendance: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const result = await attendanceService.markStudentAttendance(req.body, schoolId, req.user._id)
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
    const { date, time, academicSessionId } = req.body
    const result = await attendanceService.teacherCheckIn(
      req.user._id,
      req.user.schoolId,
      date,
      time,
      academicSessionId
    )
    res.status(200).json({ status: 200, message: 'Checked in', data: result })
  }),

  teacherCheckOut: asyncHandler(async (req, res) => {
    const { date, time } = req.body
    const result = await attendanceService.teacherCheckOut(
      req.user._id,
      req.user.schoolId,
      date,
      time
    )
    res.status(200).json({ status: 200, message: 'Checked out', data: result })
  }),

  getTeacherAttendance: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const { teacherId, startDate, endDate } = req.query
    const targetTeacherId = teacherId || req.user._id // if no teacherId, get own
    const result = await attendanceService.getTeacherAttendance(
      schoolId,
      targetTeacherId,
      startDate,
      endDate
    )
    res.status(200).json({ status: 200, data: result })
  }),
}
