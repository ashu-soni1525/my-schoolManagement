const parentModel = require('../modules/parent/parent.model')
const enrollmentModel = require('../modules/student/enrollment.model')
const StudentDetails = require('../modules/student/studentDetails.model')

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
const canAccessStudentData = async (user, schoolId, targetStudentId, operation = 'view') => {
  switch (user.role) {
    case 'SUPER_ADMIN':
      return true
    case 'ADMIN':
      return user.school_id?.toString() === schoolId.toString()
    case 'TEACHER': {
      if (user.school_id?.toString() !== schoolId.toString()) return false
      // Teacher can view student if student is in a class the teacher teaches
      const studentDetail = await StudentDetails.findOne({ userId: targetStudentId, schoolId })
      if (!studentDetail) return false
      const enrollment = await enrollmentModel.findOne({
        studentId: studentDetail.userId,
        schoolId,
        result: 'active',
      })
      if (!enrollment) return false
      const Timetable = require('../timetable/timetable.model')
      const teaches = await Timetable.findOne({
        schoolId,
        classId: enrollment.classId,
        sectionId: enrollment.sectionId,
        'entries.teacherId': user.id,
      })
      return !!teaches
    }
    case 'PARENT': {
      const parent = await Parent.findOne({ userId: user.id, schoolId })
      if (!parent) return false
      // Check if any child matches the target student's userId
      const studentDetail = await StudentDetails.findOne({
        userId: targetStudentId,
        schoolId,
      }).select('userId')
      if (!studentDetail) return false
      return parent.children.some((c) => c.studentId.toString() === studentDetail.userId.toString())
    }
    case 'STUDENT': {
      const studentDetail = await StudentDetails.findOne({ userId: user.id, schoolId }).select(
        '_id'
      )
      if (!studentDetail) return false
      return studentDetail.userId.toString() === targetStudentId.toString()
    }
    default:
      return false
  }
}

module.exports = { canAccessStudentProfile, canAccessStudentData }
