const express = require('express')
const router = express.Router()
const {
  getParentWithChildren,
  getMyChildren,
  getMyChildrenAssignments,
  getParentPayments,
} = require('./parent.controller')
const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')
const workflowValidation = require('../../validations/exam/exam.workflow.validation')
const workflowController = require('../exam/exam.workflow.controller')

// Get parent details with children by parent ID (Admin/SuperAdmin/Parent)
router.get('/my-children', authenticate, authorizeRoles('PARENT'), getMyChildren)

router.get(
  '/my-children-assignments',
  authenticate,
  authorizeRoles('PARENT'),
  getMyChildrenAssignments
)

router.get('/payments', authenticate, authorizeRoles('PARENT'), getParentPayments)
router.get(
  '/results',
  authenticate,
  authorizeRoles('PARENT'),
  workflowValidation.validate('parentResults'),
  workflowController.getParentResults
)

router.get(
  '/:parentId',
  authenticate,
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'PARENT', 'STUDENT', 'TEACHER', 'STAFF'),
  getParentWithChildren
)

module.exports = router
