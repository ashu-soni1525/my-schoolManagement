const express = require('express')
const router = express.Router()

const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')
const workflowValidation = require('../../validations/exam/exam.workflow.validation')
const workflowController = require('./exam.workflow.controller')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware')

router.use(authenticate, subscriptionGuard, authorizeRoles('TEACHER'))

router.get('/', workflowController.getTeacherExamList)
router.get(
  '/classes',
  workflowValidation.validate('teacherClassesByExam'),
  workflowController.getTeacherClassesByExam
)
router.get(
  '/subjects',
  workflowValidation.validate('teacherSubjectsByClassExam'),
  workflowController.getTeacherSubjectsByClassExam
)
router.get(
  '/students',
  workflowValidation.validate('teacherStudentsForMarks'),
  workflowController.getTeacherStudentsForMarks
)
router.post('/marks', workflowController.upsertTeacherMarks)
router.get(
  '/marks',
  workflowValidation.validate('teacherMarksView'),
  workflowController.getTeacherMarksView
)
router.get(
  '/marks/template',
  workflowValidation.validate('teacherStudentsForMarks'),
  workflowController.downloadBulkTemplate
)
router.post(
  '/marks/bulk-upload',
  workflowController.uploadBulkMarksFile,
  workflowController.bulkUploadMarks
)

module.exports = router
