const express = require("express");
const router = express.Router();

const superAdminRoute = require("../modules/user/user.routes");
const superAdminSchoolROutes = require("../modules/super-admin/superadmin.routes");

router.get("/", (req, res) => res.json({ status: "ok" }));

//  FIX HERE
///////////----------super admin routes----------///////////
router.use("/super-admin", superAdminRoute);
router.use("/superadmin/school", superAdminSchoolROutes);

module.exports = router;
