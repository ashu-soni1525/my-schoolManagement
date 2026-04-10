const { body, param, query } = require('express-validator')
const { validatorMiddleware } = require('../../middleware/error.middleware')
const { ORDERED_FLOW } = require('../../modules/exam/examStatus.helper')

module.exports.validate = (method) => {
  switch (method) {
    case 'createExam': {
      return [
        body('name').trim().notEmpty().withMessage('Exam name is required'),
        body('classId').isMongoId().withMessage('Valid classId is required'),
        body('startDate').isISO8601().withMessage('Valid startDate is required'),
        body('endDate')
          .isISO8601()
          .withMessage('Valid endDate is required')
          .custom((value, { req }) => {
            if (new Date(value) < new Date(req.body.startDate)) {
              throw new Error('endDate must be greater than or equal to startDate')
            }
            return true
          }),
        body('status').optional().isIn(ORDERED_FLOW).withMessage('Invalid exam status'),
        validatorMiddleware,
      ]
    }

    case 'updateExam': {
      return [
        param('id').isMongoId().withMessage('Invalid exam id'),
        body('name').optional().trim().notEmpty().withMessage('Exam name cannot be empty'),
        body('classId').optional().isMongoId().withMessage('Invalid classId'),
        body('startDate').optional().isISO8601().withMessage('Invalid startDate'),
        body('endDate')
          .optional()
          .isISO8601()
          .withMessage('Invalid endDate')
          .custom((value, { req }) => {
            if (req.body.startDate && new Date(value) < new Date(req.body.startDate)) {
              throw new Error('endDate must be greater than or equal to startDate')
            }
            return true
          }),
        body('status').optional().isIn(ORDERED_FLOW).withMessage('Invalid exam status'),
        validatorMiddleware,
      ]
    }

    case 'listExams': {
      return [
        query('classId').optional().isMongoId().withMessage('Invalid classId'),
        query('status').optional().isIn(ORDERED_FLOW).withMessage('Invalid exam status'),
        query('startDate').optional().isISO8601().withMessage('Invalid startDate'),
        query('endDate').optional().isISO8601().withMessage('Invalid endDate'),
        query('page').optional().isInt({ min: 1 }).withMessage('Invalid page'),
        query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Invalid limit'),
        validatorMiddleware,
      ]
    }

    case 'examIdParam': {
      return [param('id').isMongoId().withMessage('Invalid exam id'), validatorMiddleware]
    }

    case 'addExamSubjects': {
      return [
        param('id').isMongoId().withMessage('Invalid exam id'),
        body('subjects').isArray({ min: 1 }).withMessage('subjects must be a non-empty array'),
        body('subjects.*.subjectId').isMongoId().withMessage('Invalid subjectId'),
        body('subjects.*.maxMarks')
          .isFloat({ min: 0 })
          .withMessage('maxMarks must be a number greater than or equal to 0'),
        body('subjects.*.passMarks')
          .isFloat({ min: 0 })
          .withMessage('passMarks must be a number greater than or equal to 0')
          .custom((value, { req, path }) => {
            const idx = Number(path.match(/subjects\.(\d+)\.passMarks/)?.[1] || -1)
            const maxMarks = req.body.subjects?.[idx]?.maxMarks
            if (maxMarks !== undefined && Number(value) > Number(maxMarks)) {
              throw new Error('passMarks cannot be greater than maxMarks')
            }
            return true
          }),
        body('subjects.*.examDate').isISO8601().withMessage('Invalid examDate'),
        validatorMiddleware,
      ]
    }

    case 'upsertMarks': {
      return [
        param('id').isMongoId().withMessage('Invalid exam id'),
        body('marks').isArray({ min: 1 }).withMessage('marks must be a non-empty array'),
        body('marks.*.subjectId').isMongoId().withMessage('Invalid subjectId'),
        body('marks.*.studentId').isMongoId().withMessage('Invalid studentId'),
        body('marks.*.marksObtained')
          .isFloat({ min: 0 })
          .withMessage('marksObtained must be a number greater than or equal to 0'),
        validatorMiddleware,
      ]
    }

    case 'getExamMarks': {
      return [
        param('id').isMongoId().withMessage('Invalid exam id'),
        query('studentId').optional().isMongoId().withMessage('Invalid studentId'),
        query('subjectId').optional().isMongoId().withMessage('Invalid subjectId'),
        query('page').optional().isInt({ min: 1 }).withMessage('Invalid page'),
        query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Invalid limit'),
        validatorMiddleware,
      ]
    }

    case 'generateResult': {
      return [param('id').isMongoId().withMessage('Invalid exam id'), validatorMiddleware]
    }

    case 'getExamResults': {
      return [
        param('id').isMongoId().withMessage('Invalid exam id'),
        query('studentId').optional().isMongoId().withMessage('Invalid studentId'),
        query('resultStatus').optional().isIn(['pass', 'fail']).withMessage('Invalid resultStatus'),
        query('page').optional().isInt({ min: 1 }).withMessage('Invalid page'),
        query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Invalid limit'),
        validatorMiddleware,
      ]
    }

    case 'getStudentResults': {
      return [
        param('id').isMongoId().withMessage('Invalid student id'),
        query('examId').optional().isMongoId().withMessage('Invalid examId'),
        query('page').optional().isInt({ min: 1 }).withMessage('Invalid page'),
        query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Invalid limit'),
        validatorMiddleware,
      ]
    }

    default:
      return []
  }
}
