const express = require('express')
const router = express.Router()
const holidayController = require('./holiday.controller')
const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware')

router.use(authenticate, subscriptionGuard)

// Only SUPER_ADMIN and ADMIN can create/update/delete holidays
router.post('/', authorizeRoles('ADMIN'), holidayController.createHoliday)
router.put('/:holidayId', authorizeRoles('ADMIN'), holidayController.updateHoliday)
router.delete('/:holidayId', authorizeRoles('ADMIN'), holidayController.deleteHoliday)

router.get(
  '/',
  authorizeRoles('ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  holidayController.getHolidays
)
router.get('/:id', holidayController.getHoliday)

module.exports = router
