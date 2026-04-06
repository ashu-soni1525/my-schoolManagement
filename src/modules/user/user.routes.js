const express = require('express')
const { login, changePassword } = require('./user.controller')

const router = express.Router()

router.post('/', login)
router.put('/change-password', changePassword)

module.exports = router
