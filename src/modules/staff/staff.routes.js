const express = require('express')
// const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware.js')

const router = express.Router()
const {
  createStaff,
  getAllStaff,
  getStaffById,
  updateStaff,
  deleteStaff,
  generateStaffSalary,
  getStaffSalaries,
  getStaffSalaryInvoice,
  uploadStaffDocument,
  getAllClassesController,
  getTeacherById,
} = require('./staff.controller.js')
const { protectAdmin, authenticate, authorizeRoles } = require('../../middleware/auth.middleware')
const { staffDocuments } = require('../../utils/cloudinary/docUpload')
const validationRuleStaff = require('../../validations/staff/staff.js')
// Create Staff
router.get('/teacher', authenticate, getTeacherById)

router.get('/class/get', authenticate, authorizeRoles('TEACHER'), getAllClassesController)
router.get('/:staffId', authenticate, getStaffById)

router.use(protectAdmin)
router.post('/create', validationRuleStaff.validate('createStaff'), createStaff)
router.get(
  '/:staffId/salary',
  validationRuleStaff.validate('getStaffSalaryHistory'),
  getStaffSalaries
)
router.get(
  '/:staffId/salary/:salaryId/invoice',
  validationRuleStaff.validate('getStaffSalaryInvoice'),
  getStaffSalaryInvoice
)
router.post(
  '/:staffId/salary/generate',
  validationRuleStaff.validate('generateStaffSalary'),
  generateStaffSalary
)

// // Get all Staff
router.get('/', getAllStaff)

router.put('/:staffId', validationRuleStaff.validate('updateStaff'), updateStaff)

router.delete('/:staffId', deleteStaff)

// // Upload Documents
router.post('/:userId/documents', staffDocuments, uploadStaffDocument)

// // Change Password
// router.post('/:staffId/change-password', changePassword)

module.exports = router
