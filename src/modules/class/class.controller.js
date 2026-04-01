const adminClassService = require('../class/class.service.js')
const { default: mongoose } = require('mongoose')
const asyncHandler = require('../../utils/asyncHandler')
const { AppError } = require('../../utils/AppError')

const adminClassController = {
  addClassController: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    console.log('schoolId', schoolId)
    const data = req.body

    const result = await adminClassService.addClass(data, schoolId)

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(201).json({
      success: true,
      message: result.message,
      results: result.newClass,
    })
  }),

  updateClassController: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const { classId } = req.params
    const data = req.body

    if (!mongoose.Types.ObjectId.isValid(classId)) {
      throw new AppError(422, 'Invalid Class Id')
    }

    const result = await adminClassService.updateClass(data, classId, schoolId)

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json({
      success: true,
      message: result.message,
      results: result.data,
    })
  }),

  getAllClassesController: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id

    const page = parseInt(req.query.page) || 1
    const limit = parseInt(req.query.limit) || 10
    const name = req.query.name || ''

    const response = await adminClassService.getAllClasses(schoolId, { page, limit, name })

    res.status(200).json({
      success: true,
      message: 'Classes fetched successfully',
      results: response.data,
      pagination: response.pagination,
    })
  }),
  deleteClassController: asyncHandler(async (req, res) => {
    const { id } = req.params
    const schoolId = req.user.school_id

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(422, 'Invalid Class Id')
    }

    const result = await adminClassService.deleteClass(id, schoolId)

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json({
      success: true,
      message: result.message,
      results: null,
    })
  }),
}
module.exports = adminClassController
