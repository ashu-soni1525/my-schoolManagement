const express = require('express')
const router = express.Router()

const examController = require('./exam.controller')
const examValidation = require('../../validations/exam/exam.validation')
const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware')

router.use(authenticate, subscriptionGuard)

router.post(
  '/',
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN'),
  examValidation.validate('createExam'),
  examController.createExam
)

router.get(
  '/',
  authorizeRoles('ADMIN', 'TEACHER', 'STUDENT'),
  examValidation.validate('listExams'),
  examController.listExams
)

router.get(
  '/:id',
  authorizeRoles('ADMIN', 'TEACHER', 'STUDENT'),
  examValidation.validate('examIdParam'),
  examController.getExamById
)

router.put(
  '/:id',
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN'),
  examValidation.validate('updateExam'),
  examController.updateExam
)

router.delete(
  '/:id',
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN'),
  examValidation.validate('examIdParam'),
  examController.deleteExam
)

router.post(
  '/:id/subjects',
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN'),
  examValidation.validate('addExamSubjects'),
  examController.addExamSubjects
)

router.get(
  '/:id/subjects',
  authorizeRoles('ADMIN', 'TEACHER', 'STUDENT'),
  examValidation.validate('examIdParam'),
  examController.getExamSubjects
)

router.post(
  '/:id/marks',
  authorizeRoles('TEACHER'),
  examValidation.validate('upsertMarks'),
  examController.upsertMarks
)

router.get(
  '/:id/marks',
  authorizeRoles('ADMIN', 'TEACHER'),
  examValidation.validate('getExamMarks'),
  examController.getExamMarks
)

router.post(
  '/:id/generate-result',
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN'),
  examValidation.validate('generateResult'),
  examController.generateResult
)

router.get(
  '/:id/results',
  authorizeRoles('ADMIN', 'TEACHER', 'STUDENT'),
  examValidation.validate('getExamResults'),
  examController.getExamResults
)

router.get(
  '/student/:id/results',
  authorizeRoles('ADMIN', 'TEACHER', 'STUDENT'),
  examValidation.validate('getStudentResults'),
  examController.getStudentResults
)
router.get(
  '/timetable/:examId',
  authorizeRoles('ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  examController.getExamTimetable
)
module.exports = router
