const asyncHandler = require('../../utils/asyncHandler')
const holidayService = require('./holiday.service')
const { AppError } = require('../../utils/AppError')

module.exports = {
  createHoliday: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const holiday = await holidayService.createHoliday(req.body, schoolId)
    res.status(201).json({ status: 201, message: 'Holiday created', data: holiday })
  }),

  getHolidays: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const { page, limit, search } = req.query
    const result = await holidayService.getHolidays(schoolId, page, limit, search)
    res.status(200).json({ status: 200, data: result })
  }),

  getHoliday: asyncHandler(async (req, res) => {
    const schoolId = req.user.schoolId
    const { id } = req.params
    const holiday = await holidayService.getHolidayById(id, schoolId)
    res.status(200).json({ status: 200, data: holiday })
  }),

  updateHoliday: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const { holidayId } = req.params
    const holiday = await holidayService.updateHoliday(holidayId, req.body, schoolId)
    res.status(200).json({ status: 200, message: 'Holiday updated', data: holiday })
  }),

  deleteHoliday: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const { holidayId } = req.params
    await holidayService.deleteHoliday(holidayId, schoolId)
    res.status(200).json({ status: 200, message: 'Holiday deleted successfully' })
  }),
}
