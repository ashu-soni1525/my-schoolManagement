const express = require('express')
const router = express.Router()
// const { protect, restrictTo } = require('../../middlewares/auth');
const periodController = require('./period.controller')
const { authorizeRoles, authenticate } = require('../../middleware/auth.middleware')

// router.use(protect);
// router.use(restrictTo('admin', 'super_admin'));

router.post('/periods', authenticate, authorizeRoles('ADMIN'), periodController.createPeriod)
router.get(
  '/periods',
  authenticate,
  authorizeRoles('ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  periodController.getPeriods
)
router.put('/periods/:id', authenticate, authorizeRoles('ADMIN'), periodController.updatePeriod)
router.delete('/periods/:id', authenticate, authorizeRoles('ADMIN'), periodController.deletePeriod)

module.exports = router
