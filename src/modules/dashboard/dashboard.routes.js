const express = require('express')
const router = express.Router()
const dashboardController = require('./dashboard.controller')
const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware')

router.use(authenticate)

router.get('/student', authorizeRoles('STUDENT'), dashboardController.getStudentDashboardController)

module.exports = router
