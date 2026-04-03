const express = require('express')
const router = express.Router()
// const { protect, restrictTo } = require('../../middlewares/auth');
const periodController = require('./period.controller')

// router.use(protect);
// router.use(restrictTo('admin', 'super_admin'));

router.post('/periods', periodController.createPeriod)
router.get('/periods', periodController.getPeriods)
router.put('/periods/:id', periodController.updatePeriod)
router.delete('/periods/:id', periodController.deletePeriod)

module.exports = router
