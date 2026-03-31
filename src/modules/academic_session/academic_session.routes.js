const express = require('express')
const router = express.Router()

const validationRule = require('../../validations/academic_session/academic_session.js')
const academicSessionController = require('./academic_session.controller.js')
const { protectSuperAdmin } = require('../../middleware/auth.middleware.js')

router.post(
  '/',
  protectSuperAdmin,
  validationRule.validate('addSession'),
  academicSessionController.createSession
)
router.get(
  '/:schoolId',
  protectSuperAdmin,
  academicSessionController.getAllSessionsController
)
router.get(
  '/session/:id',
  protectSuperAdmin,
  academicSessionController.getSessionByIdController
)
router.put(
  '/session/:id',
  protectSuperAdmin,
  validationRule.validate('updateSession'),
  academicSessionController.updateSessionController
)

module.exports = router
