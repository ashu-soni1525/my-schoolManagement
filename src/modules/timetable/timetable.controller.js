const { AppError } = require('../../utils/AppError')
const asyncHandler = require('../../utils/asyncHandler')
const timetableService = require('./timetable.service')

module.exports = {
  assignTimetable: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const timetable = await timetableService.assignTimetable(req.body, schoolId)
    res.status(200).json({ status: 200, message: 'Timetable saved', data: timetable })
  }),
  getTimetable: asyncHandler(async (req, res) => {
    const { classId, sectionId } = req.query
    if (!classId || !sectionId) {
      throw new AppError(400, 'academicSessionId, classId, sectionId required')
    }
    const timetable = await timetableService.getTimetable(
      req.user,
      req.user.school_id,
      classId,
      sectionId
    )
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
