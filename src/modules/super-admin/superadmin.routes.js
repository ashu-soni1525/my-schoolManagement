const express = require('express')
const router = express.Router()

const schoolController = require('./superadmin.controller')
const { protectSuperAdmin } = require('../../middleware/auth.middleware')

// ─── Register School ─────────────────────────────────────────────
router.post('/school-reg', protectSuperAdmin, schoolController.registerSchool)

// ─── Get All Schools ─────────────────────────────────────────────
// router.get(
//   "/",
//   protectSuperAdmin,authorize("SUPER_ADMIN"),
//   schoolController.getAllSchools
// )

// // // ─── Get Single School ───────────────────────────────────────────
// router.get(
//   "/:id", protectSuperAdmin,authorize("SUPER_ADMIN"),
//   schoolController.getSchoolById
// )

// // // ─── Activate / Deactivate School ────────────────────────────────
// router.patch(
//   "/:id/status",
//   protectSuperAdmin,authorize("SUPER_ADMIN"),
//   schoolController.toggleSchoolStatus
// )

module.exports = router
