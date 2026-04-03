const express = require('express')
const router = express.Router()
// const { protect, restrictTo } = require('../../middlewares/auth');
const timetableController = require('./timetable.controller')

// router.use(protect);
// router.use(restrictTo('admin', 'super_admin'));

router.post('/timetable', timetableController.assignTimetable)
router.get('/timetable', timetableController.getTimetable)
router.delete(
  '/timetable/:academicSessionId/:classId/:sectionId',
  timetableController.deleteTimetable
)

module.exports = router
