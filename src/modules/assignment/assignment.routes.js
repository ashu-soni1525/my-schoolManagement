const express = require('express')
const router = express.Router()
const assignmentController = require('./assignment.controller.js')
const { uploadAssignmanet, attachTempFilePath } = require('../../utils/cloudinary/docUpload.js')

const { parseMultipartJSONFields } = require('../../utils/helpers.js')

const { authorizeRoles, authenticate } = require('../../middleware/auth.middleware.js')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware.js')

const assignmentDoc = [
  'title',
  'description',
  'classId',
  'sectionId',
  'subjectId',
  'dueDate',
  'academicSessionId',
]

router.use(authenticate, subscriptionGuard)

router.post(
  '/upload-assignment',
  authorizeRoles('TEACHER'),
  uploadAssignmanet.single('file'),
  attachTempFilePath,
  parseMultipartJSONFields(assignmentDoc),
  assignmentController.uploadAssignmentController
)
router.get(
  '/get-assignment',
  authorizeRoles('TEACHER'),
  assignmentController.getAssignmentsController
)
router.delete(
  '/delete-assignment/:assignmentId',
  authorizeRoles('TEACHER'),
  assignmentController.deleteAssignmentController
)
router.put(
  '/update-assignment/:assignmentId',
  authorizeRoles('TEACHER'),
  uploadAssignmanet.single('file'),
  attachTempFilePath,
  assignmentController.updateAssignmentController
)
router.get(
  '/teacher/submissions',
  authorizeRoles('TEACHER'),
  assignmentController.getTeacherSubmissions
)
router.put(
  '/feedback/:submissionId',
  authorizeRoles('TEACHER'),
  assignmentController.giveSubmissionFeedbackController
)
router.get(
  '/submission-report',
  authorizeRoles('TEACHER'),
  assignmentController.getSubmissionReport
)
module.exports = router
