const express = require('express')
const router = express.Router()

const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')
const workflowValidation = require('../../validations/exam/exam.workflow.validation')
const workflowController = require('./exam.workflow.controller')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware')

router.get(
  '/results',
  authenticate,
  subscriptionGuard,
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN'),
  workflowValidation.validate('adminResults'),
  workflowController.getAdminExamResults
)

module.exports = router
