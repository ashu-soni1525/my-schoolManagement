// const asyncHandler = require('../../utils/asyncHandler')
// // const { getParentWithChildren } = require('./parent.service')
// const { AppError } = require('../../utils/AppError')

const { AppError } = require('../../utils/AppError')
const asyncHandler = require('../../utils/asyncHandler')
const { getParentWithChildren } = require('./parent.service')

module.exports = {
  // Get parent details with children information by parent ID
  getParentWithChildren: asyncHandler(async (req, res, next) => {
    const { parentId } = req.params
    const schoolId = req.user?.school_id

    if (!schoolId) {
      throw new AppError(400, 'School context missing')
    }

    const result = await getParentWithChildren(parentId, schoolId, req.user)

    res.status(200).json({
      status: 200,
      message: 'Parent details with children retrieved successfully',
      data: result,
    })
  }),

  // Get parent's own details with children (for parent role)
}
