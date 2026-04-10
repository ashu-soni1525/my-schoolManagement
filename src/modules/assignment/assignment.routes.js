const express = require('express')
const router = express.Router()
const assignmentController = require('./assignment.controller.js')
const { uploadAssignmanet, attachTempFilePath } = require('../../utils/cloudinary/docUpload.js')

const { parseMultipartJSONFields } = require('../../utils/helpers.js')

const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware.js')

const assignmentDoc = [
  'title',
  'description',
  'classId',
  'sectionId',
  'subjectId',
  'dueDate',
  'academicSessionId',
]

router.post(
  '/upload-assignment',
  authenticate,
  authorizeRoles('TEACHER'),
  uploadAssignmanet.single('file'),
  attachTempFilePath,
  parseMultipartJSONFields(assignmentDoc),
  assignmentController.uploadAssignmentController
)
router.get(
  '/get-assignment',
  authenticate,
  authorizeRoles('TEACHER'),
  assignmentController.getAssignmentsController
)
router.delete(
  '/delete-assignment/:assignmentId',
  authenticate,
  authorizeRoles('TEACHER'),
  assignmentController.deleteAssignmentController
)
router.put(
  '/update-assignment/:assignmentId',
  authenticate,
  authorizeRoles('TEACHER'),
  uploadAssignmanet.single('file'),
  attachTempFilePath,
  assignmentController.updateAssignmentController
)
router.get(
  '/teacher/submissions',
  authenticate,
  authorizeRoles('TEACHER'),
  assignmentController.getTeacherSubmissions
)
router.put(
  '/feedback/:submissionId',
  authenticate,
  authorizeRoles('TEACHER'),
  assignmentController.giveSubmissionFeedbackController
)
router.get(
  '/submission-report',
  authenticate,
  authorizeRoles('TEACHER'),
  assignmentController.getSubmissionReport
);
module.exports = router
