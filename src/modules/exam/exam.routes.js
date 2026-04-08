const express = require('express')
const router = express.Router()

const examController = require('./exam.controller')
const examValidation = require('../../validations/exam/exam.validation')
const tenantMiddleware = require('../../middleware/tenant.middleware')
const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')

router.post(
  '/',
  authenticate,
  tenantMiddleware,
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN'),
  examValidation.validate('createExam'),
  examController.createExam
)

router.get(
  '/',
  authenticate,
  tenantMiddleware,
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT'),
  examValidation.validate('listExams'),
  examController.listExams
)

router.get(
  '/:id',
  authenticate,
  tenantMiddleware,
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT'),
  examValidation.validate('examIdParam'),
  examController.getExamById
)

router.put(
  '/:id',
  authenticate,
  tenantMiddleware,
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN'),
  examValidation.validate('updateExam'),
  examController.updateExam
)

router.delete(
  '/:id',
  authenticate,
  tenantMiddleware,
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN'),
  examValidation.validate('examIdParam'),
  examController.deleteExam
)

router.post(
  '/:id/subjects',
  authenticate,
  tenantMiddleware,
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN'),
  examValidation.validate('addExamSubjects'),
  examController.addExamSubjects
)

router.get(
  '/:id/subjects',
  authenticate,
  tenantMiddleware,
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT'),
  examValidation.validate('examIdParam'),
  examController.getExamSubjects
)

router.post(
  '/:id/marks',
  authenticate,
  tenantMiddleware,
  authorizeRoles('TEACHER'),
  examValidation.validate('upsertMarks'),
  examController.upsertMarks
)

router.get(
  '/:id/marks',
  authenticate,
  tenantMiddleware,
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN', 'TEACHER'),
  examValidation.validate('getExamMarks'),
  examController.getExamMarks
)

router.post(
  '/:id/generate-result',
  authenticate,
  tenantMiddleware,
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN'),
  examValidation.validate('generateResult'),
  examController.generateResult
)

router.get(
  '/:id/results',
  authenticate,
  tenantMiddleware,
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT'),
  examValidation.validate('getExamResults'),
  examController.getExamResults
)

router.get(
  '/student/:id/results',
  authenticate,
  tenantMiddleware,
  authorizeRoles('ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT'),
  examValidation.validate('getStudentResults'),
  examController.getStudentResults
)
router.get(
  '/timetable/:examId',
  authenticate,

  authorizeRoles('ADMIN', 'TEACHER', 'STUDENT', 'PARENT'),
  examController.getExamTimetable
)
module.exports = router
