const express = require('express')
const router = express.Router()

const validationRule = require('../../validations/academic_session/academic_session.js')
const academicSessionController = require('./academic_session.controller.js')
const { protectAdmin } = require('../../middleware/auth.middleware.js')
// const { protectSuperAdmin } = require('../../middleware/auth.middleware.js')
router.use(protectAdmin)
router.post(
  '/',
  
  validationRule.validate('addSession'),
  academicSessionController.createSession
)
router.get('/:schoolId', academicSessionController.getAllSessionsController)
router.get('/session/:id', academicSessionController.getSessionByIdController)
router.put(
  '/session/:id',

  validationRule.validate('updateSession'),
  academicSessionController.updateSessionController
)

module.exports = router
