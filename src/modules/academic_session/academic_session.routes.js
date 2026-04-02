const express = require('express')
const router = express.Router()

const validationRule = require('../../validations/academic_session/academic_session.js')
const academicSessionController = require('./academic_session.controller.js')
const { protectAdmin } = require('../../middleware/auth.middleware.js')

router.post(
  '/',
  protectAdmin,
  validationRule.validate('addSession'),
  academicSessionController.createSession
)
router.get('/', protectAdmin, academicSessionController.getAllSessionsController)
router.get('/session/:id', protectAdmin, academicSessionController.getSessionByIdController)
router.put(
  '/session/:id',
  protectAdmin,
  validationRule.validate('updateSession'),
  academicSessionController.updateSessionController
)

router.get('/sync-academics', academicSessionController.syncAcademicSessions)

module.exports = router
