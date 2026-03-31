const express = require('express')
const router = express.Router()

const schoolController = require('./superadmin.controller')
const { protectSuperAdmin } = require('../../middleware/auth.middleware')
router.use(protectSuperAdmin)
// ─── Register School ─────────────────────────────────────────────
router.post('/school-reg', schoolController.registerSchool)

// ─── Get All Schools ─────────────────────────────────────────────
router.get(
  "/schools",
  schoolController.getAllSchools
)

// // // ─── Get Single School ───────────────────────────────────────────
router.get(
  "/school/:id",
  schoolController.getSchoolById
)

// // // ─── Activate / Deactivate School ────────────────────────────────
router.patch(
  "/:id/status",
  protectSuperAdmin,
  schoolController.toggleSchoolStatus
)

module.exports = router
