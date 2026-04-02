const express = require('express')
const router = express.Router()

const loginRoute = require('../modules/user/user.routes')
const sunscriptionPlanRoute = require('../modules/subscription/subscriptionplan.routes')
const sunscriptionRoute = require('../modules/subscription/subscription.routes')
const academicSessionRoute = require('../modules/academic_session/academic_session.routes')
const { protectSuperAdmin } = require('../middleware/auth.middleware')
const superAdminRoute = require('../modules/super-admin/superadmin.routes')
const { schoolDoc } = require('../utils/cloudinary/docUpload')
const { uploadToCloudinary } = require('../utils/cloudinary/upload')
const staffRoute = require('../modules/staff/staff.routes')
const studentRoute = require('../modules/student/student.routes')
const classRoute = require('../modules/class/class.routes')

////////SETUP OF CLOUDINARY UPLOAD ///////////////////

// router.post('/', schoolDoc,(async(req, res) => {
//    const ans = await uploadToCloudinary(req.files.schoolLogo[0].path,'categories/images')
//     console.log(req.files, 'files',ans)
//     res.json({ status: 'ok' })})
// )

//  FIX HERE
router.use('/user/login', loginRoute)

//super admin
router.use('/super-admin', superAdminRoute)
router.use('/subscription-plan', sunscriptionPlanRoute)
router.use('/subscription', sunscriptionRoute)
router.use('/academic-session', academicSessionRoute)
router.use('/staff', staffRoute)

///////------------AMDMIN ROUTES------------------///////
router.use('/admin', classRoute)

// student
router.use('/student', studentRoute)

module.exports = router
