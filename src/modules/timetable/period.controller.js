const asyncHandler = require('../../utils/asyncHandler')
const timetableService = require('./timetable.service')

module.exports = {
  createPeriod: asyncHandler(async (req, res) => {
    const period = await timetableService.createPeriod(req.body, req.user.schoolId)
    res.status(201).json({ status: 201, data: period })
  }),
  getPeriods: asyncHandler(async (req, res) => {
    const { academicSessionId } = req.query
    if (!academicSessionId) throw new AppError(400, 'academicSessionId required')
    const periods = await timetableService.getPeriods(req.user.schoolId, academicSessionId)
    res.status(200).json({ status: 200, data: periods })
  }),
  updatePeriod: asyncHandler(async (req, res) => {
    const period = await timetableService.updatePeriod(req.params.id, req.body, req.user.schoolId)
    res.status(200).json({ status: 200, data: period })
  }),
  deletePeriod: asyncHandler(async (req, res) => {
    await timetableService.deletePeriod(req.params.id, req.user.schoolId)
    res.status(200).json({ status: 200, message: 'Period deleted' })
  }),
}
