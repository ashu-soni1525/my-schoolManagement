const express = require('express')
const router = express.Router()
const schoolController = require('./superadmin.controller')
const validationRule = require('../../validations/admin/admin.validation')

const { protectSuperAdmin, protectAdmin } = require('../../middleware/auth.middleware')

// ─── Register School ─────────────────────────────────────────────
router.post('/school-reg', protectSuperAdmin, schoolController.registerSchool)

// ─── Get All Schools ─────────────────────────────────────────────
router.get('/schools', protectSuperAdmin, schoolController.getAllSchools)

// // // ─── Get Single School ───────────────────────────────────────────
router.get('/school/:id', protectSuperAdmin, schoolController.getSchoolById)

// // // ─── Activate / Deactivate School ────────────────────────────────
router.patch('/:id/status', protectSuperAdmin, schoolController.toggleSchoolStatus)

//////////---------CREATE ROLE BY ADMIN---------//////////

router.post(
  '/role',
  protectSuperAdmin,
  validationRule.validate('createRole'),
  schoolController.createRoleController
)
router.get('/role', protectSuperAdmin, schoolController.getRolesController)
router.get('/role/:id', protectSuperAdmin, schoolController.getRoleByIdController)
router.put(
  '/role/:id',
  protectSuperAdmin,
  validationRule.validate('updateRole'),
  schoolController.updateRoleController
)
router.delete('/role/:id', protectSuperAdmin, schoolController.deleteRoleController)

module.exports = router
