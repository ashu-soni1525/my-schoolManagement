const express = require('express')
const router = express.Router()
const dashboardController = require('./dashboard.controller.js')

const { authorizeRoles, authenticate } = require('../../middleware/auth.middleware.js')

router.get(
  '/dashboard/teacher',
  authenticate,
  authorizeRoles('TEACHER'),
  dashboardController.getTeacherDashboard
)
module.exports = router
