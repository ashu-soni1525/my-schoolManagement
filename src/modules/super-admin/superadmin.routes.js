const express = require('express')
const router = express.Router()
const superAdminController = require('./superadmin.controller')

const { protectSuperAdmin, protectAdmin } = require('../../middleware/auth.middleware')

<<<<<<< HEAD
const schoolController = require('./superadmin.controller')
const { protectSuperAdmin } = require('../../middleware/auth.middleware')
const validationRule = require('../../validations/superAdmin/schoolRegistration')

router.use(protectSuperAdmin)
// ─── Register School ─────────────────────────────────────────────
router.post('/school-reg', validationRule.validate('addSchool'), schoolController.registerSchool)
=======
// ─── Register School ─────────────────────────────────────────────
router.post('/school-reg', protectSuperAdmin,superAdminController.registerSchool)
>>>>>>> 2b46e2b58b3a37fba5cf60ed43151e4e305020c0

// ─── Get All Schools ─────────────────────────────────────────────
router.get('/schools',protectSuperAdmin, superAdminController.getAllSchools)

// // // ─── Get Single School ───────────────────────────────────────────
router.get('/school/:id',protectSuperAdmin, superAdminController.getSchoolById)

// // // ─── Activate / Deactivate School ────────────────────────────────
router.patch('/:id/status', protectSuperAdmin, superAdminController.toggleSchoolStatus)

//////////---------CREATE ROLE BY ADMIN---------//////////

router.post('/role',protectAdmin, superAdminController.createRole)
router.get('/role', protectAdmin,superAdminController.getRoles)
router.get('/role/:id',protectAdmin, superAdminController.getRoleById)
router.put('/role/:id',protectAdmin, superAdminController.updateRole)
router.delete('/role/:id',protectAdmin, superAdminController.deleteRole)

module.exports = router
