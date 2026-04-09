const { AppError } = require('../../utils/AppError')
const asyncHandler = require('../../utils/asyncHandler')
const enrollmentModel = require('../student/enrollment.model')
const studentDetailsModel = require('../student/studentDetails.model')
const timetableService = require('./timetable.service')

const getStudentActiveClassSection = async (userId, schoolId) => {
  const studentDetail = await studentDetailsModel.findOne({ userId, schoolId })
  if (!studentDetail) throw new AppError(404, 'Student profile not found')

  const activeEnrollment = await enrollmentModel
    .findOne({
      studentId: studentDetail.userId,
      schoolId,
      result: 'active',
    })
    .select('classId sectionId')

  if (!activeEnrollment) throw new AppError(404, 'No active enrollment found')

  return {
    classId: activeEnrollment.classId,
    sectionId: activeEnrollment.sectionId,
  }
}

module.exports = {
  assignTimetable: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const timetable = await timetableService.assignTimetable(req.body, schoolId)
    res.status(200).json({ status: 200, message: 'Timetable saved', data: timetable })
  }),
  getTimetable: asyncHandler(async (req, res) => {
    const user = req.user
    const schoolId = user.school_id
    let { classId, sectionId } = req.query

    if (user.role === 'STUDENT') {
      const { classId: autoClassId, sectionId: autoSectionId } = await getStudentActiveClassSection(
        user.id,
        schoolId
      )
      classId = autoClassId
      sectionId = autoSectionId
    }

    if (!classId || !sectionId) {
      throw new AppError(400, 'classId and sectionId are required')
    }

    const timetable = await timetableService.getTimetable(user, schoolId, classId, sectionId)
    res.status(200).json({ status: 200, data: timetable })
  }),
  deleteTimetable: asyncHandler(async (req, res) => {
    const { classId, sectionId } = req.query
    if (!classId || !sectionId) {
      throw new AppError(400, 'academicSessionId, classId, sectionId required')
    }

    await timetableService.deleteTimetable(req.user.school_id, classId, sectionId)
    res.status(200).json({ status: 200, message: 'Timetable deleted' })
  }),
}
