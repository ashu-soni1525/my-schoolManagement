const express = require('express')
// const {  authorizeRoles } = require('../../middleware/auth.middleware.js')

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
  getAssignedClasses,
} = require('./staff.controller.js')
const { authorizeRoles, authenticate } = require('../../middleware/auth.middleware')
const { staffDocuments } = require('../../utils/cloudinary/docUpload')
const validationRuleStaff = require('../../validations/staff/staff.js')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware.js')
// Create Staff

router.use(authenticate, subscriptionGuard)

router.get('/teacher', getTeacherById)
router.get('/class/get', authorizeRoles('TEACHER'), getAllClassesController)
router.get('/:staffId', getStaffById)

router.get('/teacher/classes', authenticate, authorizeRoles('TEACHER'), getAssignedClasses)

router.use(authorizeRoles('ADMIN'))
router.post('/create', validationRuleStaff.validate('createStaff'), createStaff)
router.use(authorizeRoles('ADMIN'))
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
