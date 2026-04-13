const express = require('express')
const router = express.Router()
const timetableController = require('./timetable.controller')
const { authorizeRoles, authenticate } = require('../../middleware/auth.middleware')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware')

router.use(authenticate, subscriptionGuard)

router.post('/timetable', authorizeRoles('ADMIN'), timetableController.assignTimetable)
router.get(
  '/timetable',
  authorizeRoles('ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  timetableController.getStudentTimetable
)
router.get(
  '/timetable/teacher',
  authorizeRoles('ADMIN', 'TEACHER'),
  timetableController.getTeacherTimetable
)
router.delete('/timetable', authorizeRoles('ADMIN'), timetableController.deleteTimetable)

module.exports = router
