const express = require('express')
const router = express.Router()
const attendanceController = require('./attendance.controller')
const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware')

// All routes require authentication
router.use(authenticate, subscriptionGuard)

// ---------- Student Attendance ----------
// Teachers & Admins can mark student attendance
router.post(
  '/student/mark',
  authorizeRoles('ADMIN', 'TEACHER'),
  attendanceController.markStudentAttendance
)
// View student attendance: student sees own, parent sees child's, teacher/admin see any
router.get(
  '/student',
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  attendanceController.getStudentAttendance
)
// Class-wise attendance for teachers/admins
router.get(
  '/student/class',
  authorizeRoles('ADMIN', 'TEACHER'),
  attendanceController.getClassAttendance
)

// ---------- Teacher Attendance ----------
// Teachers check in/out
router.post('/teacher/checkin', authorizeRoles('TEACHER'), attendanceController.teacherCheckIn)
router.post('/teacher/checkout', authorizeRoles('TEACHER'), attendanceController.teacherCheckOut)
// View teacher attendance (admin sees all, teacher sees own)
router.get(
  '/teacher',
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'TEACHER'),
  attendanceController.getTeacherAttendance
)

module.exports = router
