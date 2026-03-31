const express = require('express')
const router = express.Router()
const superAdminController = require('./superadmin.controller')

const { protectSuperAdmin, protectAdmin } = require('../../middleware/auth.middleware')

const schoolController = require('./superadmin.controller')
const { protectSuperAdmin } = require('../../middleware/auth.middleware')
const validationRule = require('../../validations/superAdmin/schoolRegistration')

router.use(protectSuperAdmin)
// ─── Register School ─────────────────────────────────────────────
router.post('/school-reg', validationRule.validate('addSchool'), schoolController.registerSchool)

// ─── Get All Schools ─────────────────────────────────────────────
router.get('/schools',protectSuperAdmin, schoolController.getAllSchools)

// // // ─── Get Single School ───────────────────────────────────────────
router.get('/school/:id',protectSuperAdmin, schoolController.getSchoolById)

// // // ─── Activate / Deactivate School ────────────────────────────────
router.patch('/:id/status', protectSuperAdmin, schoolController.toggleSchoolStatus)

//////////---------CREATE ROLE BY ADMIN---------//////////

router.post('/role',protectAdmin, schoolController.createRole)
router.get('/role', protectAdmin,schoolController.getRoles)
router.get('/role/:id',protectAdmin, schoolController.getRoleById)
router.put('/role/:id',protectAdmin, schoolController.updateRole)
router.delete('/role/:id',protectAdmin, schoolController.deleteRole)

module.exports = router
