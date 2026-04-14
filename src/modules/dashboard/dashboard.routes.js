// routes/admin/analytics.routes.js
const router = require('express').Router()
const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')
const { getAdminAnalytics } = require('./dashboard.controller')

router.use(authenticate)

router.get('/dashboard/admin', authorizeRoles('ADMIN'), getAdminAnalytics)

module.exports = router
