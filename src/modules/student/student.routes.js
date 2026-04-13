const express = require('express')
const router = express.Router()
const {
  enrollStudent,
  login,
  getProfile,
  getStudentById,
  getAllStudents,
  submitAssignmentController,
  getAssignmentsForStudentController,
  getStudentSubjects,
  getStudentSubmissionsController,
  getStudentExamTimetableController,
  getMyProfileController,
} = require('./student.controller')
const { parseMultipartJSONFields } = require('../../utils/helpers.js')
const { uploadSubmission, attachTempFilePath } = require('../../utils/cloudinary/docUpload.js')
const tenantMiddleware = require('../../middleware/tenant.middleware')

const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')
const workflowValidation = require('../../validations/exam/exam.workflow.validation')
const workflowController = require('../exam/exam.workflow.controller')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware.js')

const submissionDoc = ['assignmentId', 'classId', 'sectionId']

router.use(authenticate, subscriptionGuard)

router.post('/enroll', authorizeRoles('ADMIN'), enrollStudent)
// router.get(
//   '/profile/:studentId?',
//
//   authorizeRoles('SUPER_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
//   getProfile
// )
router.get('/subjects', getStudentSubjects)
router.get('/profile', authorizeRoles('STUDENT'), getMyProfileController)
router.get('/exam-timetable', authorizeRoles('STUDENT'), getStudentExamTimetableController)
router.get(
  '/results',
  authorizeRoles('STUDENT'),
  workflowValidation.validate('studentResults'),
  workflowController.getStudentOwnResults
)
router.get(
  '/results/pdf',
  authorizeRoles('STUDENT'),
  workflowValidation.validate('studentResults'),
  workflowController.downloadStudentResultPdf
)
router.get('/', authorizeRoles('SUPER_ADMIN', 'ADMIN', 'TEACHER'), getAllStudents)
router.get(
  '/profile/:studentId?',
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  getProfile
)

router.get('/assignments', authorizeRoles('STUDENT'), getAssignmentsForStudentController)
router.get('/my-submission', authorizeRoles('STUDENT'), getStudentSubmissionsController)
// router.get('/:studentId',  getStudentById)

//////////////------------ SUBMISSION------------------////////////////
router.post(
  '/submit',
  authorizeRoles('STUDENT'),
  uploadSubmission.array('file'),
  attachTempFilePath,
  parseMultipartJSONFields(submissionDoc),
  submitAssignmentController
)

// router.get(
//   '/assignments',
//
//   authorizeRoles('STUDENT'),
//   getAssignmentsForStudentController
// )

router.get('/:studentId?', getStudentById)
router.get('profile/:studentId?', getStudentById)
// router.get('/subjects', getStudentSubjects)
// router.get(
//   "/assignments/download/:assignmentId",
//   studentController.downloadAssignment,
// );
// router.get(
//   "/my-submissions",
//   studentController.getMySubmissions,
// );

module.exports = router
