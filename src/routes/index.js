const express = require('express')
const router = express.Router()

const loginRoute = require('../modules/user/user.routes')
const subscriptionPlanRoute = require('../modules/subscription/subscriptionplan.routes')
const subscriptionRoute = require('../modules/subscription/subscription.routes')
const academicSessionRoute = require('../modules/academic_session/academic_session.routes')
const superAdminRoute = require('../modules/super-admin/superadmin.routes')
const staffRoute = require('../modules/staff/staff.routes')
const studentRoute = require('../modules/student/student.routes')
const classRoute = require('../modules/class/class.routes')
const feesRoute = require('../modules/fees/fee.routes')
const timetableRoute = require('../modules/timetable/timetable.routes')
const periodRoute = require('../modules/timetable/period.routes')
const holidayRoute = require('../modules/holidays/holiday.routes')
const examRoute = require('../modules/exam/exam.routes')
const teacherExamRoute = require('../modules/exam/teacher.exam.routes')
const adminExamRoute = require('../modules/exam/admin.exam.routes')
const attendanceRoute = require('../modules/attendance/attendance.routes')
const teacherAssignmentRoute = require('../modules/assignment/assignment.routes')
const parentRoute = require('../modules/parent/parent.routes')
const dashboardRoute = require('../modules/dashboard/dashboard.routes')

////////SETUP OF CLOUDINARY UPLOAD ///////////////////

// router.post('/', schoolDoc,(async(req, res) => {
//    const ans = await uploadToCloudinary(req.files.schoolLogo[0].path,'categories/images')
//     console.log(req.files, 'files',ans)
//     res.json({ status: 'ok' })})
// )

//  FIX HERE
router.use('/user', loginRoute, dashboardRoute)

router.use('/attendance', attendanceRoute)
//super admin
router.use('/super-admin', superAdminRoute)
router.use('/subscription-plan', subscriptionPlanRoute)
router.use('/subscription', subscriptionRoute)
router.use('/academic-session', academicSessionRoute)
router.use('/staff', staffRoute)

///////------------AMDMIN ROUTES------------------///////
router.use('/admin', classRoute)
router.use('/admin/fees', feesRoute)
router.use('/timetable', timetableRoute, periodRoute)
router.use('/holiday', holidayRoute)

// student
router.use('/student', studentRoute)
router.use('/dashboard', dashboardRoute)
router.use('/exam', examRoute)
router.use('/teacher/exams', teacherExamRoute)
router.use('/admin/exam', adminExamRoute)

///////------------TEACHER ROUTES------------------///////
router.use('/teacher/assignment&notes', teacherAssignmentRoute)

///////------------PARENT ROUTES------------------///////
router.use('/parent', parentRoute)
router.use('/dashboard', dashboardRoute)

module.exports = router
