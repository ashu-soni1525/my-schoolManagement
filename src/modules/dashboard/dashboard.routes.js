const express = require('express')
const router = express.Router()
const dashboardController = require('./dashboard.controller.js')

const { authorizeRoles, authenticate } = require('../../middleware/auth.middleware.js')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware')

router.use(authenticate, subscriptionGuard)
router.get('/dashboard/teacher', authorizeRoles('TEACHER'), dashboardController.getTeacherDashboard)
router.get('/student', authorizeRoles('STUDENT'), dashboardController.getStudentDashboardController)
router.get('/parent-dashboard', authorizeRoles('PARENT'), dashboardController.getParentDashboard)
router.get('/dashboard/admin', authorizeRoles('ADMIN'), dashboardController.getAdminAnalytics)

module.exports = router
