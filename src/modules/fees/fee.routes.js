const router = require('express').Router()
const validationRule = require('../../validations/admin/admin.validation.js')
const feeController = require('../fees/fee.controller.js')
const { protectAdmin } = require('../../middleware/auth.middleware.js')

router
  .post('/fees-structure', protectAdmin, feeController.createFeeStructure)
  .put('/fees-structure/:id', protectAdmin, feeController.updateFeeStructure)
router.get('/fees-structure', protectAdmin, feeController.getFeeStructures)
router.delete('/fees-structure/:id', protectAdmin, feeController.deleteFeeStructure)
router.post('/student-payment', protectAdmin, feeController.createStudentPayment);

module.exports = router
