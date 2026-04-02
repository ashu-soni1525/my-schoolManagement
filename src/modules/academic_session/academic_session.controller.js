const { default: mongoose } = require('mongoose')
const asyncHandler = require('../../utils/asyncHandler')
const academicSessionService = require('./academic_session.service')
const { AppError } = require('../../utils/AppError')

const academicSessionController = {
  createSession: asyncHandler(async (req, res) => {
    const adminId = req.user?._id
    const schoolId = req.user?.school_id
    const { startDate, endDate } = req.body

    const session = await academicSessionService.createSession(
      startDate,
      endDate,
      adminId,
      schoolId
    )

    res.status(201).json({
      success: true,
      message: 'Academic Session created successfully',
      results: session,
    })
  }),

  getAllSessionsController: asyncHandler(async (req, res) => {
    const schoolId = req.user?.school_id

    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid School Id')
    }

    const response = await academicSessionService.getAllSessions(schoolId)

    res.status(200).json({
      success: true,
      message: 'Academic Session fetched successfully',
      results: response,
    })
  }),

  getSessionByIdController: asyncHandler(async (req, res) => {
    const { id } = req.params

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(422, 'Invalid Session Id')
    }

    console.log(id)

    const response = await academicSessionService.getSessionById(id)

    res.status(200).json({
      success: true,
      message: 'Academic Session fetched successfully',
      results: response,
    })
  }),

  updateSessionController: asyncHandler(async (req, res) => {
    const { id } = req.params

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(422, 'Invalid Session Id')
    }

    const response = await academicSessionService.updateSession(id, req.body)

    res.status(200).json({
      success: true,
      message: 'Academic Session updated successfully',
      results: response,
    })
  }),

  syncAcademicSessions: asyncHandler(async (req, res) => {
    const { processed, updated } = await academicSessionService.syncAcademicSessions()
    res.status(200).json({
      success: true,
      message: 'Academic Session updated successfully',
      processed,
      updated,
    })
  }),
}
module.exports = academicSessionController
