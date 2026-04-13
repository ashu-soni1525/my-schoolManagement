const express = require('express')
const router = express.Router()
const periodController = require('./period.controller')
const { authorizeRoles, authenticate } = require('../../middleware/auth.middleware')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware')

router.use(authenticate, subscriptionGuard)

router.post('/periods', authorizeRoles('ADMIN'), periodController.createPeriod)
router.get(
  '/periods',
  authorizeRoles('ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  periodController.getPeriods
)
router.put('/periods/:id', authorizeRoles('ADMIN'), periodController.updatePeriod)
router.delete('/periods/:id', authorizeRoles('ADMIN'), periodController.deletePeriod)

module.exports = router
