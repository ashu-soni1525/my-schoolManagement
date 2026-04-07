const express = require('express')
const router = express.Router()
const {
  enrollStudent,
  login,
  getProfile,
  getStudentById,
  getAllStudents,
} = require('./student.controller')
const { protectAdmin, authenticate, authorizeRoles } = require('../../middleware/auth.middleware')

router.post('/enroll', protectAdmin, enrollStudent)
router.get(
  '/profile/:studentId?',
  authenticate,
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  getProfile
)

router.get('/', authenticate, authorizeRoles('SUPER_ADMIN', 'ADMIN', 'TEACHER'), getAllStudents)
router.get('/:studentId', authenticate, getStudentById)

module.exports = router
