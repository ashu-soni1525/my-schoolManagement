const express = require('express')
const router = express.Router()
const { getParentWithChildren, getMyChildren ,getMyChildrenAssignments,getMyChildrenFees} = require('./parent.controller')
const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware')

router.use(authenticate, subscriptionGuard)

// Get parent details with children by parent ID (Admin/SuperAdmin/Parent)
router.get(
  '/my-children-fees',
  authorizeRoles('PARENT'),
  getMyChildrenFees
)
router.get(
  '/my-children-assignments',
  authenticate,
  authorizeRoles('PARENT'),
  getMyChildrenAssignments
)

router.get(
  '/my-children',
  authenticate,
  authorizeRoles('PARENT'),
  getMyChildren
)
router.get(
  '/:parentId',
  authenticate,
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'PARENT', 'STUDENT', 'TEACHER', 'STAFF'),
  getParentWithChildren
)

module.exports = router
