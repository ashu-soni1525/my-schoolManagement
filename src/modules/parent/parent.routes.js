const express = require('express')
const router = express.Router()
const { authorizeRoles, authenticate } = require('../../middleware/auth.middleware')
const workflowValidation = require('../../validations/exam/exam.workflow.validation')
const workflowController = require('../exam/exam.workflow.controller')
const {
  getParentWithChildren,
  getMyChildren,
  getMyChildrenAssignments,
  getMyChildrenFees,
  getParentPayments,
} = require('./parent.controller')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware')

router.use(authenticate, subscriptionGuard)

// Get parent details with children by parent ID (Admin/SuperAdmin/Parent)
router.get('/my-children', authorizeRoles('PARENT'), getMyChildren)

router.get('/my-children-assignments', authorizeRoles('PARENT'), getMyChildrenAssignments)

router.get('/payments', authorizeRoles('PARENT'), getParentPayments)
router.get('/my-children-fees', authorizeRoles('PARENT'), getMyChildrenFees)
router.get(
  '/results',
  authorizeRoles('PARENT'),
  workflowValidation.validate('parentResults'),
  workflowController.getParentResults
)

router.get(
  '/:parentId',
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'PARENT', 'STUDENT', 'TEACHER', 'STAFF'),
  getParentWithChildren
)

module.exports = router
