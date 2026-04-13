const express = require('express')
const router = express.Router()

const validationRule = require('../../validations/academic_session/academic_session.js')
const academicSessionController = require('./academic_session.controller.js')
const { authenticate } = require('../../middleware/auth.middleware.js')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware.js')

router.get('/sync-academics', academicSessionController.syncAcademicSessions)

router.use(authenticate, subscriptionGuard)

router.post('/', validationRule.validate('addSession'), academicSessionController.createSession)
router.get('/', academicSessionController.getAllSessionsController)
router.get('/session/:id', academicSessionController.getSessionByIdController)
router.put(
  '/session/:id',
  validationRule.validate('updateSession'),
  academicSessionController.updateSessionController
)

module.exports = router
