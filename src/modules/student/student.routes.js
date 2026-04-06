const express = require('express')
const router = express.Router()
const { enrollStudent, login, getProfile } = require('./student.controller')
const { protectAdmin, authenticate, authorizeRoles } = require('../../middleware/auth.middleware')
// const { protect } = require('../../middlewares/auth'); // your auth middleware

router.post('/enroll', protectAdmin, enrollStudent)
router.get(
  '/profile/:studentId?',
  authenticate,
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  getProfile
)

module.exports = router
