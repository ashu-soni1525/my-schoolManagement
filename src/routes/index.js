const express = require('express')
const router = express.Router()

const superAdminRoute = require('../modules/user/user.routes')
const sunscriptionPlanRoute = require('../modules/subscription/subscriptionplan.routes')
const { protectSuperAdmin } = require('../middleware/auth.middleware')

router.get('/', (req, res) => res.json({ status: 'ok' }))

//  FIX HERE
router.use('/super-admin', superAdminRoute)
router.use('/subscription-plan', 
    // protectSuperAdmin, 
    sunscriptionPlanRoute)

module.exports = router
