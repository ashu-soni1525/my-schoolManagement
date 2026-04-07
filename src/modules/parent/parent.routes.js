const express = require('express')
const router = express.Router()
const { getParentWithChildren, getMyDetails } = require('./parent.controller')
const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')

// Get parent details with children by parent ID (Admin/SuperAdmin/Parent)
router.get(
  '/:parentId',
  authenticate,
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'PARENT', 'STUDENT', 'TEACHER', 'STAFF'),
  getParentWithChildren
)

module.exports = router
