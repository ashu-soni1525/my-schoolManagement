const schoolService = require('./superadmin.service')

const schoolController = {
  // ─── Register School ─────────────────────────────
  registerSchool: async (req, res, next) => {
    try {
      const superAdminId = req.user.userId

      const school = await schoolService.registerSchool({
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

      const result = await schoolService.getAllSchools({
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

      const school = await schoolService.toggleSchoolStatus(id, isActive)

      return res.status(200).send({
        success: true,
        message: `School ${isActive ? 'activated' : 'deactivated'} successfully`,
        data: school,
      })
    } catch (error) {
      next(error)
    }
  },
}

module.exports = schoolController
