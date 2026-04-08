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
} = require('./student.controller')
const { parseMultipartJSONFields } = require('../../utils/helpers.js')
const { uploadSubmission, attachTempFilePath } = require('../../utils/cloudinary/docUpload.js')

const { protectAdmin, authenticate, authorizeRoles } = require('../../middleware/auth.middleware')

const submissionDoc = ['assignmentId', 'classId', 'sectionId']
router.post('/enroll', protectAdmin, enrollStudent)
// router.get(
//   '/profile/:studentId?',
//   authenticate,
//   authorizeRoles('SUPER_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
//   getProfile
// )
router.get('/subjects', authenticate, getStudentSubjects)
router.get('/', authenticate, authorizeRoles('SUPER_ADMIN', 'ADMIN', 'TEACHER'), getAllStudents)
router.get(
  '/profile/:studentId?',
  authenticate,
  authorizeRoles('SUPER_ADMIN', 'ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  getProfile
)

router.get(
  '/assignments',
  authenticate,
  authorizeRoles('STUDENT'),
  getAssignmentsForStudentController
)
router.get(
  '/my-submission',
  authenticate,
  authorizeRoles('STUDENT'),
  getStudentSubmissionsController
)
// router.get('/:studentId', authenticate, getStudentById)

//////////////------------ SUBMISSION------------------////////////////
router.post(
  '/submit',
  authenticate,
  authorizeRoles('STUDENT'),
  uploadSubmission.array('file'),
  attachTempFilePath,
  parseMultipartJSONFields(submissionDoc),
  submitAssignmentController
)

// router.get(
//   '/assignments',
//   authenticate,
//   authorizeRoles('STUDENT'),
//   getAssignmentsForStudentController
// )

router.get('/:studentId?', authenticate, getStudentById)
router.get('profile/:studentId?', authenticate, getStudentById)
// router.get('/subjects',authenticate, getStudentSubjects)
// router.get(
//   "/assignments/download/:assignmentId",
//   studentController.downloadAssignment,
// );
// router.get(
//   "/my-submissions",
//   studentController.getMySubmissions,
// );

module.exports = router
