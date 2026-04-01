const router = require('express').Router()
// const validationRule = require("../../../validations/admin.auth.js");
const adminClassController = require('../class/class.controller.js')
const { protectAdmin } = require('../../middleware/auth.middleware.js')

router.post(
  '/class',
  protectAdmin,
  // validationRule.validate("registerClass"),
  adminClassController.addClassController
)
router.put(
  '/class/:classId',
  protectAdmin,
  // validationRule.validate("updateClass"),
  adminClassController.updateClassController
)
router.get('/class/get/all', protectAdmin, adminClassController.getAllClassesController)
router.delete('/class/:id', protectAdmin, adminClassController.deleteClassController)
module.exports = router
