const express = require('express')
const router = express.Router()
const superAdminController = require('./superadmin.controller')

const { protectSuperAdmin } = require('../../middleware/auth.middleware')
router.use(protectSuperAdmin)
// ─── Register School ─────────────────────────────────────────────
router.post('/school-reg', superAdminController.registerSchool)

// ─── Get All Schools ─────────────────────────────────────────────
router.get('/schools', superAdminController.getAllSchools)

// // // ─── Get Single School ───────────────────────────────────────────
router.get('/school/:id', superAdminController.getSchoolById)

// // // ─── Activate / Deactivate School ────────────────────────────────
router.patch('/:id/status', protectSuperAdmin, superAdminController.toggleSchoolStatus)

//////////---------CREATE ROLE BY ADMIN---------//////////

router.post('/role', superAdminController.createRole)
router.get('/role', superAdminController.getRoles)
router.get('/role/:id', superAdminController.getRoleById)
router.put('/role/:id', superAdminController.updateRole)
router.delete('/role/:id', superAdminController.deleteRole)

module.exports = router
