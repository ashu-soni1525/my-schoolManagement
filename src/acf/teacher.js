// utils/accessControl.js (or inside attendance service)
const canAccessTeacherAttendance = async (user, schoolId, targetTeacherId) => {
  switch (user.role) {
    case 'SUPER_ADMIN':
      return true

    case 'ADMIN':
      return user.school_id?.toString() === schoolId.toString()

    case 'TEACHER':
      return (
        user.school_id?.toString() === schoolId.toString() &&
        user._id.toString() === targetTeacherId.toString()
      )

    default:
      return false
  }
}

module.exports = { canAccessTeacherAttendance }
