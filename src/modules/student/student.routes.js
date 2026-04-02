const express = require('express')
const router = express.Router()
const { enrollStudent, login } = require('./student.controller')
const { protectAdmin } = require('../../middleware/auth.middleware')
// const { protect } = require('../../middlewares/auth'); // your auth middleware

router.post('/enroll', protectAdmin, enrollStudent)

module.exports = router
