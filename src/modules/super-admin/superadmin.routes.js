const express = require('express')
const router = express.Router()
const superAdminController = require('./superadmin.controller')

const { protectSuperAdmin, protectAdmin } = require('../../middleware/auth.middleware')

// ─── Register School ─────────────────────────────────────────────
router.post('/school-reg', protectSuperAdmin,superAdminController.registerSchool)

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
