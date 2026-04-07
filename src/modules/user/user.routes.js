const express = require('express')
const { login, changePassword } = require('./user.controller')
const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')

const router = express.Router()

router.post('/', login)
router.put(
  '/change-password',
  authenticate,
  authorizeRoles('ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  changePassword
)

module.exports = router
