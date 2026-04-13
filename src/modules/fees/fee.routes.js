const router = require('express').Router()
const validationRule = require('../../validations/admin/admin.validation.js')
const feeController = require('../fees/fee.controller.js')
const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware.js')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware.js')

router.use(authenticate, subscriptionGuard, authorizeRoles('ADMIN'))

router
  .post('/fees-structure', feeController.createFeeStructure)
  .put('/fees-structure/:id', feeController.updateFeeStructure)
router.get('/fees-structure', feeController.getFeeStructures)
router.delete('/fees-structure/:id', feeController.deleteFeeStructure)
router.post('/student-payment', feeController.createStudentPayment)

module.exports = router
