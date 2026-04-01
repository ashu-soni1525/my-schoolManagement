const express = require('express')
const router = express.Router()

const loginRoute = require('../modules/user/user.routes')
const sunscriptionPlanRoute = require('../modules/subscription/subscriptionplan.routes')
const sunscriptionRoute = require('../modules/subscription/subscription.routes')
const academicSessionRoute = require('../modules/academic_session/academic_session.routes')
const { protectSuperAdmin } = require('../middleware/auth.middleware')
const superAdminRoute = require('../modules/super-admin/superadmin.routes')
const classRoute = require('../modules/class/class.routes')

// router.get('/', (req, res) => res.json({ status: 'ok' }))

//  FIX HERE
router.use('/user/login', loginRoute)

//super admin
router.use('/super-admin', superAdminRoute)
router.use('/subscription-plan', sunscriptionPlanRoute)
router.use('/subscription', sunscriptionRoute)
router.use('/academic-session', academicSessionRoute)

///////------------AMDMIN ROUTES------------------///////
router.use('/admin', classRoute)

module.exports = router
