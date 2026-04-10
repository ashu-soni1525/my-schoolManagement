const express = require('express')
const router = express.Router()
// const { protect, restrictTo } = require('../../middlewares/auth');
const timetableController = require('./timetable.controller')
const { authorizeRoles, authenticate } = require('../../middleware/auth.middleware')

// router.use(protect);
// router.use(restrictTo('admin', 'super_admin'));

router.post(
  '/timetable',
  authenticate,
  authorizeRoles('ADMIN'),
  timetableController.assignTimetable
)
router.get(
  '/timetable',
  authenticate,
  authorizeRoles('ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  timetableController.getStudentTimetable
)
router.get(
  '/timetable/teacher',
  authenticate,
  authorizeRoles('ADMIN', 'TEACHER'),
  timetableController.getTeacherTimetable
)
router.delete(
  '/timetable',
  authenticate,
  authorizeRoles('ADMIN'),
  timetableController.deleteTimetable
)

module.exports = router
