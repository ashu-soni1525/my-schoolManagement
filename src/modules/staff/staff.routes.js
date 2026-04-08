const express = require('express')
// const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware.js')

const router = express.Router()
const {
  createStaff,
  getAllStaff,
  getStaffById,
  updateStaff,
  deleteStaff,
  updateSalary,
  uploadStaffDocument,
  getStaffByEmployeeId,
  getAllClassesController,
  changePassword,
  getTeacherById,
} = require('./staff.controller.js')
const { protectAdmin, authenticate, authorizeRoles } = require('../../middleware/auth.middleware')
const { staffDocuments } = require('../../utils/cloudinary/docUpload')
const validationRuleStaff = require('../../validations/staff/staff.js')
// Create Staff
router.get('/teacher', authenticate, getTeacherById)

router.get('/:staffId', authenticate, getStaffById)
router.get('/class/get', authenticate, authorizeRoles('TEACHER'), getAllClassesController)

router.use(protectAdmin)
router.post('/create', validationRuleStaff.validate('createStaff'), createStaff)

// // Get all Staff
router.get('/', getAllStaff)

// // Get Staff by ID

// // Update Staff
router.put('/:staffId', validationRuleStaff.validate('updateStaff'), updateStaff)

// // Delete Staff
router.delete('/:staffId', deleteStaff)

// // Upload Documents
router.post('/:userId/documents', staffDocuments, uploadStaffDocument)

// // Change Password
// router.post('/:staffId/change-password', changePassword)

module.exports = router
