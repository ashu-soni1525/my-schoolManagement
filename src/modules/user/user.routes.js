const express = require('express')
const { login, changePassword, getUsersBySchool, adminProfile } = require('./user.controller')
const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')

const router = express.Router()

router.post('/login', login)
router.put(
  '/login/change-password',
  authenticate,
  authorizeRoles('ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  changePassword
)
router.get('/list-users', authenticate, authorizeRoles('ADMIN'), getUsersBySchool)
router.get('/profile', authenticate, authorizeRoles('ADMIN'), adminProfile)

module.exports = router
