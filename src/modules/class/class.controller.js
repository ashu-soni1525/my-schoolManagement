const adminClassService = require('../class/class.service.js')
const { default: mongoose } = require('mongoose')
const asyncHandler = require('../../utils/asyncHandler')
const { AppError } = require('../../utils/AppError')

const adminClassController = {
  addClassController: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    console.log('schoolId', schoolId)
    const data = req.body
    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid school Id')
    }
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
    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid school Id')
    }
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
    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid school Id')
    }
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
    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid school Id')
    }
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
    })
  }),

  //////////////----------section controller------------------////////////////

  createSectionController: asyncHandler(async (req, res) => {
    const schoolId = req.user?.school_id
    const data = req.body
    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid school Id')
    }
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
    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid school Id')
    }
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
    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid school Id')
    }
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

  //////////////----------subjects controller------------------////////////////

  addSubjectsController: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const data = req.body
    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid school Id')
    }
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
    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid school Id')
    }
    if (!mongoose.Types.ObjectId.isValid(subjectId)) {
      throw new AppError(422, 'Invalid Subject Id')
    }

    const result = await adminClassService.updateSubject(data, subjectId, schoolId)

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json({
      success: true,
      message: result.message,
      results: result.data,
    })
  }),

  // getAllSubjectsController: asyncHandler(async (req, res) => {
  //   const schoolId = req.user.school_id
  //   const page = parseInt(req.query.page, 10) || 1
  //   const limit = parseInt(req.query.limit, 10) || 10
  //   const { name } = req.query

  //   const result = await adminClassService.getSubjects(schoolId, page, limit, name)
  // if (!mongoose.Types.ObjectId.isValid(schoolId)) {
  //     throw new AppError(422, 'Invalid school Id')
  //   }
  //   if (!result.success) {
  //     throw new AppError(400, result.message)
  //   }

  //   res.status(200).json({
  //     success: true,
  //     message: result.message,
  //     results: {
  //       docs: result.subjects,
  //       ...result.pagination,
  //     },
  //   })
  // }),

  getAllSubjectsController: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id

    // ✅ Validate FIRST (before DB call)
    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid school Id')
    }

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1)
    const limit = Math.max(parseInt(req.query.limit, 10) || 10, 1)
    const { name } = req.query

    const result = await adminClassService.getSubjects(schoolId, page, limit, name)

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    // ✅ CLEAN RESPONSE (no docs, no nesting confusion)
    res.status(200).json({
      success: true,
      message: result.message,
      results: result.subjects, // 👈 direct array
      pagination: result.pagination, // 👈 separate meta
    })
  }),

  deleteSubjectController: asyncHandler(async (req, res) => {
    const { subjectId } = req.params
    const schoolId = req.user.school_id
    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid school Id')
    }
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

  //////////////----------assign subjects in class routes------------------////////////////
  updateSubjectsOfClassController: asyncHandler(async (req, res) => {
    const { classId } = req.params
    const { subjectIds } = req.body
    const schoolId = req.user.school_id
    if (!mongoose.Types.ObjectId.isValid(classId)) {
      throw new AppError(422, 'Invalid Class Id')
    }
    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid school Id')
    }
    const result = await adminClassService.updateSubjectsOfClass(classId, subjectIds, schoolId)

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json({
      success: true,
      message: result.message,
      results: result.data,
    })
  }),

  getSubjectsOfClassController: asyncHandler(async (req, res) => {
    const { classId } = req.params
    const schoolId = req.user.school_id
    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid school Id')
    }
    if (!mongoose.Types.ObjectId.isValid(classId)) {
      throw new AppError(422, 'Invalid Class Id')
    }

    const result = await adminClassService.getSubjectsOfClass(classId, schoolId)

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json({
      success: true,
      message: result.message,
      results: result.data,
    })
  }),

  removeSubjectsFromClassController: asyncHandler(async (req, res) => {
    const { classId } = req.params
    const { subjectIds } = req.body
    const schoolId = req.user.school_id
    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid school Id')
    }
    if (!mongoose.Types.ObjectId.isValid(classId)) {
      throw new AppError(422, 'Invalid Class Id')
    }

    const result = await adminClassService.removeSubjectsFromClass(classId, subjectIds, schoolId)

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json({
      success: true,
      message: result.message,
      results: result.data,
    })
  }),
  toggleSubjectStatusController: asyncHandler(async (req, res) => {
    const { subjectId } = req.params
    const schoolId = req.user.school_id

    if (!mongoose.Types.ObjectId.isValid(subjectId)) {
      throw new AppError(422, 'Invalid Subject Id')
    }

    const result = await adminClassService.toggleSubjectStatus(subjectId, schoolId)

    if (!result.success) {
      throw new AppError(400, result.message)
    }

    res.status(200).json({
      success: true,
      message: result.message,
      results: result.data,
    })
  }),
}
module.exports = adminClassController
