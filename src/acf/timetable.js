const Enrollment = require('../modules/student/enrollment.model')
const Parent = require('../modules/parent/parent.model')
const timetableModel = require('../modules/timetable/timetable.model')

const canAccessTimetable = async (user, schoolId, classId, sectionId) => {
  switch (user.role) {
    case 'SUPER_ADMIN':
      return true

    case 'ADMIN':
      return user.school_id?.toString() === schoolId.toString()

    case 'TEACHER': {
      if (user.school_id?.toString() !== schoolId.toString()) return false
      const timetable = await timetableModel.findOne({
        schoolId,
        classId,
        sectionId,
        entries: { $elemMatch: { teacherId: user.id } },
      })
      return !!timetable
    }

    case 'PARENT': {
      const parent = await Parent.findOne({ userId: user.id, schoolId })
      if (!parent) return false

      const studentUserIds = parent.children.map((c) => c.studentId)

      const enrollment = await Enrollment.findOne({
        schoolId,
        classId,
        sectionId,
        studentId: { $in: studentUserIds },
      }).populate('studentId', 'userId')

      const StudentDetails = require('../modules/student/studentDetails.model')
      const studentDetails = await StudentDetails.find({
        userId: { $in: studentUserIds },
        schoolId,
      }).select('_id')
      const studentDetailIds = studentDetails.map((sd) => sd._id)

      const hasEnrollment = await Enrollment.exists({
        schoolId,
        classId,
        sectionId,
        studentId: { $in: studentDetailIds },
      })
      return !!hasEnrollment
    }

    case 'STUDENT': {
      const StudentDetails = require('../modules/student/studentDetails.model')
      const studentDetail = await StudentDetails.findOne({ userId: user.id, schoolId })
      if (!studentDetail) return false

      const enrollment = await Enrollment.exists({
        schoolId,
        classId,
        sectionId,
        studentId: studentDetail.userId,
      })
      return !!enrollment
    }

    default:
      return false
  }
}

module.exports = { canAccessTimetable }
