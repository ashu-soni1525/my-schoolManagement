const schoolService = require('./superadmin.service')
const superAdminService = require('./superadmin.service')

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

  createRole: async (req, res) => {
    try {
      const school_id = req.user.school_id
      const userId = req.user._id // 🔥 THIS IS THE FIX
      const role = await superAdminService.createRole({
        school_id,
        userId,
        name: req.body.name,
      })

      return res.status(201).json({
        success: true,
        message: 'ROLE_CREATED_SUCCESS',
        data: role,
      })
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || 'SOMETHING_WENT_WRONG',
        data: null,
      })
    }
  },

  // GET ALL
  getRoles: async (req, res) => {
    try {
      const school_id = req.user.school_id

      const roles = await superAdminService.getRoles(school_id)

      return res.status(200).json({
        success: true,
        message: 'ROLE_LIST',
        data: roles,
      })
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
        data: null,
      })
    }
  },

  // GET BY ID
  // GET BY ID
  getRoleById: async (req, res) => {
    try {
      const school_id = req.user?.school_id || null

      const role = await superAdminService.getRoleById(req.params.id, school_id)

      return res.status(200).json({
        success: true,
        message: 'ROLE_DETAILS',
        data: role,
      })
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message,
        data: null,
      })
    }
  },

  // UPDATE
  updateRole: async (req, res) => {
    try {
      const school_id = req.user?.school_id || null

      const role = await superAdminService.updateRole(req.params.id, req.body, school_id)

      return res.status(200).json({
        success: true,
        message: 'ROLE_UPDATED_SUCCESS',
        data: role,
      })
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message,
        data: null,
      })
    }
  },

  // DELETE
  deleteRole: async (req, res) => {
    try {
      const school_id = req.user?.school_id || null

      await superAdminService.deleteRole(req.params.id, school_id)

      return res.status(200).json({
        success: true,
        message: 'ROLE_DELETED_SUCCESS',
        data: null,
      })
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message,
        data: null,
      })
    }
  },
}

module.exports = superAdminController
