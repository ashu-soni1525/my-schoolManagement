const superAdminService = require("./superadmin.service");

const superAdminController = {
  // ─── Register School ─────────────────────────────
  registerSchool: async (req, res, next) => {
    try {
      const superAdminId = req.user._id;

      const school = await superAdminService.registerSchool({
        ...req.body,
        superAdminId,
      });

      return res.status(201).json({
        success: true,
        message: "SCHOOL_REGISTERED_SUCCESS",
        data: school,
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "SOMETHING_WENT_WRONG",
        data: null,
      });
    }
  },

  // ─── Get All Schools ─────────────────────────────
  getAllSchools: async (req, res, next) => {
    try {
      const { page, limit, search, isActive } = req.query;

      const result = await schoolService.getAllSchools({
        page: Number(page) || 1,
        limit: Number(limit) || 20,
        search,
        isActive,
      });

      return res
        .status(200)
        .json(responseData("SCHOOLS_FETCHED_SUCCESS", result, req, true));
    } catch (error) {
      next(error);
    }
  },

  // ─── Get School By ID ─────────────────────────────
  getSchoolById: async (req, res, next) => {
    try {
      const { id } = req.params;

      const school = await schoolService.getSchoolById(id);

      return res
        .status(200)
        .json(responseData("SCHOOL_FETCHED_SUCCESS", school, req, true));
    } catch (error) {
      next(error);
    }
  },

  // ─── Toggle School Status ─────────────────────────
  toggleSchoolStatus: async (req, res, next) => {
    try {
      const { id } = req.params;
      const { isActive } = req.body;

      const school = await schoolService.toggleSchoolStatus(id, isActive);

      return res
        .status(200)
        .json(responseData("SCHOOL_STATUS_UPDATED", school, req, true));
    } catch (error) {
      next(error);
    }
  },

  //////////---------CREATE ROLE BY ADMIN---------//////////

  createRole: async (req, res) => {
    try {
      const school_id = req.user.schoolId || null;

      const role = await superAdminService.createRole({
        school_id,
        name: req.body.name,
      });

      return res.status(201).json({
        success: true,
        message: "ROLE_CREATED_SUCCESS",
        data: role,
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message || "SOMETHING_WENT_WRONG",
        data: null,
      });
    }
  },

  // GET ALL
  getRoles: async (req, res) => {
    try {
      const school_id = req.user.schoolId || null;

      const roles = await superAdminService.getRoles(school_id);

      return res.status(200).json({
        success: true,
        message: "ROLE_LIST",
        data: roles,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
        data: null,
      });
    }
  },

  // GET BY ID
  getRoleById: async (req, res) => {
    try {
      const role = await superAdminService.getRoleById(req.params.id);

      return res.status(200).json({
        success: true,
        message: "ROLE_DETAILS",
        data: role,
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message,
        data: null,
      });
    }
  },

  // UPDATE
  updateRole: async (req, res) => {
    try {
      const role = await superAdminService.updateRole(req.params.id, req.body);

      return res.status(200).json({
        success: true,
        message: "ROLE_UPDATED_SUCCESS",
        data: role,
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message,
        data: null,
      });
    }
  },

  // DELETE
  deleteRole: async (req, res) => {
    try {
      await superAdminService.deleteRole(req.params.id);

      return res.status(200).json({
        success: true,
        message: "ROLE_DELETED_SUCCESS",
        data: null,
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message,
        data: null,
      });
    }
  },
};

module.exports = superAdminController;
