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

 //////////////----------section controller------------------////////////////


  createSectionController: asyncHandler(async (req, res) => {
    const schoolId = req.user?.school_id
    const data = req.body

    if (!schoolId) {
      throw new AppError(400, 'SCHOOL_ID_REQUIRED')
    }

    const result = await adminClassService.createSection(data, schoolId)

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(201).json({
      success: true,
      message: result.message,
      results: result.data,
    })
  }),

  getSectionsController: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id

    const { classId, academicSessionId } = req.query
    const page = Number(req.query.page) || 1
    const limit = Number(req.query.limit) || 10

    const result = await adminClassService.getSections(
      schoolId,
      { classId, academicSessionId },
      { page, limit }
    )

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json({
      success: true,
      message: result.message,
      results: result.data,
    })
  }),

  updateSectionController: asyncHandler(async (req, res) => {
    const { id } = req.params
    const schoolId = req.user.school_id
    const data = req.body

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(422, 'Invalid Section Id')
    }

    const result = await adminClassService.updateSection(id, schoolId, data)

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json({
      success: true,
      message: result.message,
      results: result.data,
    })
  }),

  deleteSectionController: asyncHandler(async (req, res) => {
    const { id } = req.params
    const schoolId = req.user.school_id

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(422, 'Invalid Section Id')
    }

    const result = await adminClassService.deleteSection(id, schoolId)

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json({
      success: true,
      message: result.message,
      results: null,
    })
  }),

 //////////////----------section controller------------------////////////////


  addSubjectsController: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const data = req.body

    const result = await adminClassService.addSubjects(data, schoolId)

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(201).json({
      success: true,
      message: result.message,
      results: result.data,
    })
  }),

  updateSubjectController: asyncHandler(async (req, res) => {
    const { subjectId } = req.params
    const schoolId = req.user.school_id
    const data = req.body

    if (!mongoose.Types.ObjectId.isValid(subjectId)) {
      throw new AppError(422, 'Invalid Subject Id')
    }

    const result = await adminClassService.updateSubject(
      data,
      subjectId,
      schoolId
    )

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json({
      success: true,
      message: result.message,
      results: result.data,
    })
  }),

  getAllSubjectsController: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const page = parseInt(req.query.page, 10) || 1
    const limit = parseInt(req.query.limit, 10) || 10
    const { name } = req.query

    const result = await adminClassService.getSubjects(
      schoolId,
      page,
      limit,
      name
    )

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json({
      success: true,
      message: result.message,
      results: {
        docs: result.subjects,
        ...result.pagination
      }
    })
  }),

  deleteSubjectController: asyncHandler(async (req, res) => {
    const { subjectId } = req.params
    const schoolId = req.user.school_id

    if (!mongoose.Types.ObjectId.isValid(subjectId)) {
      throw new AppError(422, 'Invalid Subject Id')
    }

    const result = await adminClassService.deleteSubject(subjectId, schoolId)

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
