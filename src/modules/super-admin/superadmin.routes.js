const express = require("express");
const router = express.Router();
const superAdminController = require("./superadmin.controller");
const { protectSuperAdmin } = require("../../middleware/auth.middleware");

// ─── Register School ─────────────────────────────────────────────
router.post("/", protectSuperAdmin, superAdminController.registerSchool);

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

//////////---------CREATE ROLE BY ADMIN---------//////////

router.post("/role", superAdminController.createRole);
router.get("/role", superAdminController.getRoles);
router.get("/role/:id", superAdminController.getRoleById);
router.put("/role/:id", superAdminController.updateRole);
router.delete("/role/:id", superAdminController.deleteRole);

module.exports = router;
