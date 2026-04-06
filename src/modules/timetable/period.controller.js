const asyncHandler = require('../../utils/asyncHandler')
const timetableService = require('./timetable.service')

module.exports = {
  createPeriod: asyncHandler(async (req, res) => {
    console.log(req.user)
    const schoolId = req.user.school_id
    const period = await timetableService.createPeriod(req.body, schoolId)
    res.status(201).json({ status: 201, data: period })
  }),
  getPeriods: asyncHandler(async (req, res) => {
    // const { academicSessionId } = req.query
    // if (!academicSessionId) throw new AppError(400, 'academicSessionId required')
    const schoolId = req.user.school_id
    const periods = await timetableService.getPeriods(schoolId)
    res.status(200).json({ status: 200, data: periods })
  }),
  updatePeriod: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const period = await timetableService.updatePeriod(req.params.id, req.body, schoolId)
    res.status(200).json({ status: 200, data: period })
  }),
  deletePeriod: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    await timetableService.deletePeriod(req.params.id, schoolId)
    res.status(200).json({ status: 200, message: 'Period deleted' })
  }),
}
