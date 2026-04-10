const { body, query } = require('express-validator')
const { validatorMiddleware } = require('../../middleware/error.middleware')

module.exports.validate = (method) => {
  switch (method) {
    case 'teacherClassesByExam':
      return [query('exam_id').isMongoId().withMessage('exam_id is required'), validatorMiddleware]

    case 'teacherSubjectsByClassExam':
      return [
        query('exam_id').isMongoId().withMessage('exam_id is required'),
        query('class_id').isMongoId().withMessage('class_id is required'),
        validatorMiddleware,
      ]

    case 'teacherStudentsForMarks':
      return [
        query('exam_id').isMongoId().withMessage('exam_id is required'),
        query('class_id').isMongoId().withMessage('class_id is required'),
        query('subject_id').isMongoId().withMessage('subject_id is required'),
        validatorMiddleware,
      ]

    case 'upsertTeacherMarks':
      return [
        body('exam_id').isMongoId().withMessage('exam_id is required'),
        body('class_id').isMongoId().withMessage('class_id is required'),
        body('subject_id').isMongoId().withMessage('subject_id is required'),
        body('marks').isArray({ min: 1 }).withMessage('marks must be a non-empty array'),
        body('marks.*.student_id').isMongoId().withMessage('student_id is required'),
        body('marks.*.marks').isFloat({ min: 0 }).withMessage('marks must be a positive number'),
        validatorMiddleware,
      ]

    case 'teacherMarksView':
      return [
        query('exam_id').isMongoId().withMessage('exam_id is required'),
        query('class_id').isMongoId().withMessage('class_id is required'),
        query('subject_id').isMongoId().withMessage('subject_id is required'),
        validatorMiddleware,
      ]

    case 'studentResults':
      return [
        query('exam_id').optional().isMongoId().withMessage('Invalid exam_id'),
        validatorMiddleware,
      ]

    case 'parentResults':
      return [
        query('exam_id').optional().isMongoId().withMessage('Invalid exam_id'),
        query('child_id').optional().isMongoId().withMessage('Invalid child_id'),
        validatorMiddleware,
      ]

    case 'adminResults':
      return [
        query('class_id').optional().isMongoId().withMessage('Invalid class_id'),
        query('exam_id').optional().isMongoId().withMessage('Invalid exam_id'),
        query('section_id').optional().isMongoId().withMessage('Invalid section_id'),
        query('page').optional().isInt({ min: 1 }).withMessage('Invalid page'),
        query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Invalid limit'),
        validatorMiddleware,
      ]

    default:
      return []
  }
}
