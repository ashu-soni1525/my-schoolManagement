const { AppError } = require('../../utils/AppError')
const asyncHandler = require('../../utils/asyncHandler')
const AcademicSession = require('../academic_session/academic_session.model')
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

const getActiveAcademicSessionId = async (schoolId) => {
  const activeSession = await AcademicSession.findOne({
    schoolId,
    status: 'active',
  })
    .select('_id')
    .lean()

  if (!activeSession) {
    throw new AppError(400, 'No active academic session found for this school')
  }

  return activeSession._id.toString()
}

module.exports = {
  assignTimetable: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const timetable = await timetableService.assignTimetable(req.body, schoolId)
    res.status(200).json({ status: 200, message: 'Timetable saved', data: timetable })
  }),
  getStudentTimetable: asyncHandler(async (req, res) => {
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

    const timetable = await timetableService.getStudentTimetable(user, schoolId, classId, sectionId)
    res.status(200).json({ status: 200, data: timetable })
  }),
  getTeacherTimetable: asyncHandler(async (req, res) => {
    const schoolId = req.user?.school_id
    const userRole = req.user?.role
    const userId = req.user?.id
    let { teacherId, academicSessionId } = req.query

    if (!schoolId) {
      throw new AppError(400, 'School context missing')
    }

    // Role-based permission & teacherId assignment
    if (userRole === 'TEACHER') {
      teacherId = userId
    } else if (userRole === 'ADMIN') {
      if (!teacherId) {
        throw new AppError(400, 'teacherId query parameter is required for admin')
      }
    } else {
      throw new AppError(403, 'You do not have permission to view teacher timetable')
    }

    // If academicSessionId is not provided, fetch the active session automatically
    if (!academicSessionId) {
      academicSessionId = await getActiveAcademicSessionId(schoolId)
    }

    const result = await timetableService.getTeacherTimetableService(
      teacherId,
      schoolId,
      academicSessionId
    )

    res.status(200).json({
      status: 200,
      message: 'Teacher timetable retrieved successfully',
      data: result,
    })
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
