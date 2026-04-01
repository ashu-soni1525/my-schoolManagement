const express = require('express')
const router = express.Router()
const schoolController = require('./superadmin.controller')
const validationRuleAdmin = require('../../validations/admin/admin.validation')

const { protectSuperAdmin, protectAdmin } = require('../../middleware/auth.middleware')

// const schoolController = require('./superadmin.controller')
// const { protectSuperAdmin } = require('../../middleware/auth.middleware')
const validationRule = require('../../validations/superAdmin/schoolRegistration')

router.use(protectSuperAdmin)
// ─── Register School ─────────────────────────────────────────────
router.post('/school-reg', schoolController.registerSchool)

// ─── Get All Schools ─────────────────────────────────────────────
router.get('/schools', schoolController.getAllSchools)

// // // ─── Get Single School ───────────────────────────────────────────
router.get('/school/:id', schoolController.getSchoolById)

// // // ─── Activate / Deactivate School ────────────────────────────────
router.patch('/:id/status', schoolController.toggleSchoolStatus)

//////////---------CREATE ROLE BY ADMIN---------//////////

router.post(
  '/role',

  validationRuleAdmin.validate('createRole'),
  schoolController.createRoleController
)
router.get('/role', schoolController.getRolesController)
router.get('/role/:id', schoolController.getRoleByIdController)
router.put(
  '/role/:id',
  validationRuleAdmin.validate('updateRole'),
  schoolController.updateRoleController
)
router.delete('/role/:id', schoolController.deleteRoleController)
////////////////////////////////
router.get('/admins', schoolController.getAdminsController)

module.exports = router
