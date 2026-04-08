const Attendance = require('../modules/attendance/attendance.model')

const canMarkStudentAttendance = async (user, schoolId) => {
  switch (user.role) {
    case 'SUPER_ADMIN':
      return true

    case 'ADMIN':
      return user.school_id?.toString() === schoolId.toString()

    case 'TEACHER': {
      if (user.school_id?.toString() !== schoolId.toString()) return false

      // Check if teacher has checked in today and not checked out
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const attendance = await Attendance.findOne({
        schoolId,
        type: 'teacher',
        teacherId: user.id,
        date: today,
        checkInTime: { $ne: null },
        checkOutTime: null,
      })
      return !!attendance
    }

    default:
      return false
  }
}

module.exports = { canMarkStudentAttendance }
