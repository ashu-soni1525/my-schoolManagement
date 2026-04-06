const express = require('express')
const router = express.Router()
const assignmentController = require('./assignment.controller.js')
const {uploadAssignmanet,attachTempFilePath } = require('../../utils/cloudinary/docUpload.js')

const { parseMultipartJSONFields } = require('../../utils/helpers.js')

const {
  authenticate,
  authorizeRoles,
} = require("../../middleware/auth.middleware.js");

const assignmentDoc = [
  'title',
  'description',
  'classId',
  'sectionId',
  'subjectId',
  'dueDate',
  'academicSessionId'
]

router.post(
  '/upload-assignment',
  authenticate,
  authorizeRoles("TEACHER"),
    uploadAssignmanet.single('file'),
    attachTempFilePath,
  parseMultipartJSONFields(assignmentDoc),
  assignmentController.uploadAssignmentController
)
router.get(
  '/get-assignment',
     authenticate,
  authorizeRoles("TEACHER"),
  assignmentController.getAssignmentsController
)
router.delete(
  '/delete-assignment/:assignmentId',
     authenticate,
  authorizeRoles("TEACHER"),
  assignmentController.deleteAssignmentController
)
router.put(
  '/update-assignment/:assignmentId',
  authenticate,
  authorizeRoles("TEACHER"),
  uploadAssignmanet.single('file'),
  attachTempFilePath,
  assignmentController.updateAssignmentController
)
// router.post(
//   "/notes&lecture",
//   protectTeacher,
//   authorize("teacher"),
//   materialDocFields,
//   parseMultipartJSONFields(assignmentDoc),
//   assignmentController.uploadMaterialController
// )
// router.put(
//   "/notes&lecture/:id",
//   protectTeacher,
//   authorize("teacher"),
//   materialDocFields,
//    parseMultipartJSONFields(assignmentDoc),
//   assignmentController.updateMaterialController
// )
// router.get(
//   "/notes&lecture/:assignmentId",
//   protectTeacher,
//   authorize("teacher"),
//   assignmentController.getAssignmentMaterialsController
// )
// router.delete(
//   "/notes&lecture/:id",
//   protectTeacher,
//   authorize("teacher"),
//   assignmentController.deleteMaterialController
// )
// /////////////////////// CHEACK ASSIGNMENT AND GAVE FEEDBACK////////////////////
// router.get(
// "/submissions/:assignmentId",
// protectTeacher,
// authorize("teacher"),
// assignmentController.getAssignmentSubmissions
// )

// router.put(
// "/review-submission/:submissionId",
// protectTeacher,
// authorize("teacher"),
// assignmentController.reviewSubmission
// )
module.exports = router
