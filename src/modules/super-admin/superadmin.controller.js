const schoolService = require('./superadmin.service')
const superAdminService = require('./superadmin.service')
const asyncHandler = require('../../utils/asyncHandler')
const { AppError } = require('../../utils/AppError')
const { default: mongoose } = require('mongoose')
const superAdminController = {
  // ─── Register School ─────────────────────────────
  registerSchool: async (req, res, next) => {
    try {
      const superAdminId = req.user.userId

      const school = await superAdminService.registerSchool({
        ...req.body,
        superAdminId,
      })

      return res.status(201).json({
        success: true,
        message: 'School registered successfully',
        data: school,
      })
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'SOMETHING_WENT_WRONG',
        data: null,
      })
    }
  },

  // ─── Get All Schools ─────────────────────────────
  getAllSchools: async (req, res, next) => {
    try {
      const { page, limit, search, isActive } = req.query

      const result = await superAdminService.getAllSchools({
        page: Number(page) || 1,
        limit: Number(limit) || 20,
        search,
        isActive,
      })

      return res.status(200).send({
        success: true,
        message: 'Schools fetched successfully',
        data: result,
      })
    } catch (error) {
      next(error)
    }
  },

  // ─── Get School By ID ─────────────────────────────
  getSchoolById: async (req, res, next) => {
    try {
      const { id } = req.params

      const school = await schoolService.getSchoolById(id)
      return res.status(200).send({
        success: true,
        message: 'School fetched successfully',
        data: school,
      })
    } catch (error) {
      next(error)
    }
  },

  // ─── Toggle School Status ─────────────────────────
  toggleSchoolStatus: async (req, res, next) => {
    try {
      const { id } = req.params
      const { isActive } = req.body

      const school = await superAdminService.toggleSchoolStatus(id, isActive)

      return res.status(200).send({
        success: true,
        message: `School ${isActive ? 'activated' : 'deactivated'} successfully`,
        data: school,
      })
    } catch (error) {
      next(error)
    }
  },

  //////////---------CREATE ROLE BY ADMIN---------//////////

  createRoleController: asyncHandler(async (req, res) => {
    const { name } = req.body

    if (!name) {
      throw new AppError(422, 'Role name is required')
    }

    const response = await superAdminService.createRole({ name })

    res.status(201).json({
      success: true,
      message: 'Role created successfully',
      results: response,
    })
  }),

  getRolesController: asyncHandler(async (req, res) => {
    const response = await superAdminService.getRoles()

    res.status(200).json({
      success: true,
      message: 'Roles fetched successfully',
      results: response,
    })
  }),

  getRoleByIdController: asyncHandler(async (req, res) => {
    const { id } = req.params

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(422, 'Invalid Role Id')
    }

    const response = await superAdminService.getRoleById(id)

    res.status(200).json({
      success: true,
      message: 'Role details fetched successfully',
      results: response,
    })
  }),

  updateRoleController: asyncHandler(async (req, res) => {
    const { id } = req.params

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(422, 'Invalid Role Id')
    }

    const response = await superAdminService.updateRole(id, req.body)

    res.status(200).json({
      success: true,
      message: 'Role updated successfully',
      results: response,
    })
  }),

  deleteRoleController: asyncHandler(async (req, res) => {
    const { id } = req.params

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(422, 'Invalid Role Id')
    }

    await superAdminService.deleteRole(id)

    res.status(200).json({
      success: true,
      message: 'Role deleted successfully',
      results: null,
    })
  }),
  getAdminsController: asyncHandler(async (req, res) => {
    const response = await superAdminService.getAdmins()

    res.status(200).json({
      success: true,
      message: 'Admins fetched successfully',
      results: response,
    })
  }),

  getDashboardData: asyncHandler(async (req, res) => {
    const { year } = req.query;
    const data = await superAdminService.getdashboardData(year);

    res.status(200).json({
      success: true,
      message: "Dashboard data fetched successfully",
      results: data
    })
  })
}

module.exports = superAdminController
