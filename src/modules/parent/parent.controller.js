// const asyncHandler = require('../../utils/asyncHandler')
// // const { getParentWithChildren } = require('./parent.service')
// const { AppError } = require('../../utils/AppError')

const { AppError } = require('../../utils/AppError')
const asyncHandler = require('../../utils/asyncHandler')
const {
  getParentWithChildren,
  getMyChildrenService,
  getMyChildrenAssignmentsService,
  getMyChildrenFeesService,
  getParentPayments,
} = require('./parent.service')

module.exports = {
  // Get parent details with children information by parent ID
  getParentWithChildren: asyncHandler(async (req, res, next) => {
    const { parentId } = req.params
    const schoolId = req.user.school_id
    const userRole = req.user.role

    if (!schoolId) {
      throw new AppError(400, 'School context missing')
    }

    let effectiveParentId
    if (userRole === 'PARENT') {
      effectiveParentId = req.user.id
    } else {
      if (!parentId) {
        throw new AppError(400, 'parentId is required for this role')
      }
      effectiveParentId = parentId
    }

    const result = await getParentWithChildren(effectiveParentId, schoolId, req.user)

    res.status(200).json({
      status: 200,
      message: 'Parent details with children retrieved successfully',
      data: result,
    })
  }),

  // Get parent's own details with children (for parent role)
  getMyChildren: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const userId = req.user.id

    const { page = 1, limit = 10, search, classId, sectionId } = req.query

    const result = await getMyChildrenService({
      schoolId,
      userId,
      page: Number(page),
      limit: Number(limit),
      search,
      classId,
      sectionId,
    })
    res.status(200).json({
      status: 200,
      message: 'My children fetched successfully',
      data: result,
    })
  }),
  getMyChildrenAssignments: asyncHandler(async (req, res) => {
    const userId = req.user.id
    const schoolId = req.user.school_id

    const { page = 1, limit = 10, subject, classId } = req.query

    const result = await getMyChildrenAssignmentsService({
      userId,
      schoolId,
      page: Number(page),
      limit: Number(limit),
      subject,
      classId,
    })

    res.status(200).json({
      status: 200,
      message: 'Children assignments fetched successfully',
      data: result,
    })
  }),
  getParentPayments: asyncHandler(async (req, res) => {
    const userId = req.user.id
    const schoolId = req.user.school_id

    const result = await getParentPayments({
      userId,
      schoolId,
    })

    res.status(200).json(result)
  }),
  getMyChildrenFees: asyncHandler(async (req, res) => {
    const userId = req.user.id
    const schoolId = req.user.school_id

    const { page = 1, limit = 10 } = req.query

    const result = await getMyChildrenFeesService({
      userId,
      schoolId,
      page: Number(page),
      limit: Number(limit),
    })

    res.status(200).json({
      status: 200,
      message: 'Children fees fetched successfully',
      data: result,
    })
  }),
}
