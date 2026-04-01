const express = require('express')
const router = express.Router()
const {
  createStaff,
  getAllStaff,
  getStaffById,
  updateStaff,
  deleteStaff,
  updateSalary,
  uploadDocuments,
  getStaffByEmployeeId,
  changePassword,
} = require('./staff.controller')
const { protectAdmin } = require('../../middleware/auth.middleware')

// Create Staff
router.post('/create', protectAdmin, createStaff)

// // Get all Staff
// router.get('/', getAllStaff)

// // Get Staff by ID
// router.get('/:staffId', getStaffById)

// // Get Staff by Employee ID
// router.get('/employee/:employeeId', getStaffByEmployeeId)

// // Update Staff
// router.put('/:staffId', updateStaff)

// // Delete Staff
// router.delete('/:staffId', deleteStaff)

// // Update Salary
// router.put('/:staffId/salary', updateSalary)

// // Upload Documents
// router.post('/:staffId/documents', uploadDocuments)

// // Change Password
// router.post('/:staffId/change-password', changePassword)

module.exports = router
