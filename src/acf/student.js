const parentModel = require('../modules/parent/parent.model')

const canAccessStudentProfile = async (user, studentDetails) => {
  switch (user.role) {
    case 'SUPER_ADMIN':
      return true

    case 'ADMIN':
      return user.schoolId.toString() === studentDetails.schoolId._id.toString()

    case 'TEACHER':
      return user.schoolId.toString() === studentDetails.schoolId._id.toString()

    case 'PARENT':
      return await parentModel.exists({
        userId: user.id,
        'children.studentId': studentDetails.userId,
      })

    case 'STUDENT':
      return user.id.toString() === studentDetails.userId.toString()

    default:
      return false
  }
}

module.exports = { canAccessStudentProfile }
