const express = require('express')
const router = express.Router()

const { getParentDashboard } = require('./dashboard.controller')
const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')

// ✅ Parent Dashboard
router.get(
  '/parent-dashboard',
  authenticate,
  authorizeRoles('PARENT'),
  getParentDashboard
)

module.exports = router