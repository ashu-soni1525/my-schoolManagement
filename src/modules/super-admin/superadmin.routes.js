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
  protectAdmin,
  validationRule.validate('createRole'),
  schoolController.createRole
)
router.get('/role', protectAdmin, schoolController.getRoles)
router.get('/role/:id', protectAdmin, schoolController.getRoleById)
router.put(
  '/role/:id',
  protectAdmin,
  validationRule.validate('updateRole'),
  schoolController.updateRole
)
router.delete('/role/:id', protectAdmin, schoolController.deleteRole)

module.exports = router
