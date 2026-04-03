const asyncHandler = require('../../utils/asyncHandler')
const timetableService = require('./timetable.service')

module.exports = {
  assignTimetable: asyncHandler(async (req, res) => {
    const timetable = await timetableService.assignTimetable(req.body, req.user.schoolId)
    res.status(200).json({ status: 200, message: 'Timetable saved', data: timetable })
  }),
  getTimetable: asyncHandler(async (req, res) => {
    const { academicSessionId, classId, sectionId } = req.query
    if (!academicSessionId || !classId || !sectionId) {
      throw new AppError(400, 'academicSessionId, classId, sectionId required')
    }
    const timetable = await timetableService.getTimetable(
      req.user.schoolId,
      academicSessionId,
      classId,
      sectionId
    )
    res.status(200).json({ status: 200, data: timetable })
  }),
  deleteTimetable: asyncHandler(async (req, res) => {
    const { academicSessionId, classId, sectionId } = req.params
    await timetableService.deleteTimetable(req.user.schoolId, academicSessionId, classId, sectionId)
    res.status(200).json({ status: 200, message: 'Timetable deleted' })
  }),
}
