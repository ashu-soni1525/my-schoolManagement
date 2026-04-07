const express = require('express')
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
  changePassword,
} = require('./staff.controller')
const { protectAdmin, authenticate } = require('../../middleware/auth.middleware')
const { staffDocuments } = require('../../utils/cloudinary/docUpload')
const validationRuleStaff = require('../../validations/staff/staff.js')
// Create Staff
router.get('/:staffId', authenticate, getStaffById)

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
