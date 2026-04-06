const express = require('express')
const router = express.Router()
const holidayController = require('./holiday.controller')
const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')

// Only SUPER_ADMIN and ADMIN can create/update/delete holidays
router.post('/', authenticate, authorizeRoles('ADMIN'), holidayController.createHoliday)
router.put('/:holidayId', authenticate, authorizeRoles('ADMIN'), holidayController.updateHoliday)
router.delete('/:holidayId', authenticate, authorizeRoles('ADMIN'), holidayController.deleteHoliday)

// Everyone (including teachers, students, parents) can view holidays
router.get(
  '/',
  authenticate,
  authorizeRoles('ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  holidayController.getHolidays
)
router.get('/:id', holidayController.getHoliday)

module.exports = router
