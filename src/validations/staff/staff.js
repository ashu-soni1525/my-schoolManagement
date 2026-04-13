const { body, param } = require('express-validator')
const { validatorMiddleware } = require('../../middleware/error.middleware')

module.exports.validate = (method) => {
  switch (method) {
    /*
    ==============================
    CREATE STAFF
    ==============================
    */
    case 'createStaff': {
      return [
        body('name').notEmpty().withMessage('Name is required').trim(),

        body('workEmail')
          .notEmpty()
          .withMessage('Email is required')
          .isEmail()
          .withMessage('Invalid email format')
          .normalizeEmail(),

        body('workPhone')
          .notEmpty()
          .withMessage('Phone is required')
          .isNumeric()
          .withMessage('Phone must be a number'),

        body('designation').notEmpty().withMessage('Designation is required'),

        body('date_of_joining')
          .notEmpty()
          .withMessage('Date of joining is required')
          .isISO8601()
          .withMessage('Invalid date format'),

        body('department').optional().trim(),

        body('qualification').optional().trim(),

        body('experience').optional().isNumeric().withMessage('Experience must be a number'),

        body('salary')
          .notEmpty()
          .withMessage('Salary is required')
          .isNumeric()
          .withMessage('Salary must be a number')
          .isFloat({ min: 0 })
          .withMessage('Salary must be greater than or equal to 0'),

        body('roleId')
          .notEmpty()
          .withMessage('RoleId is required')
          .isMongoId()
          .withMessage('Invalid RoleId'),

        /*
        CONTACT
        */

        body('contact.personal_email').optional().isEmail().withMessage('Invalid personal email'),

        body('contact.phone').optional().isNumeric().withMessage('Contact phone must be numeric'),

        body('contact.address').optional().trim(),
        body('contact.city').optional().trim(),
        body('contact.state').optional().trim(),
        body('contact.country').optional().trim(),

        validatorMiddleware,
      ]
    }

    /*
    ==============================
    UPDATE STAFF
    ==============================
    */

    case 'updateStaff': {
      return [
        param('staffId').isMongoId().withMessage('Invalid staff id'),

        body('name').optional().trim(),

        body('email').optional().isEmail().withMessage('Invalid email'),

        body('phone').optional().isNumeric().withMessage('Phone must be a number'),

        body('designation').optional(),

        body('date_of_joining').optional().isISO8601().withMessage('Invalid date'),

        body('department').optional().trim(),
        body('qualification').optional().trim(),

        body('experience').optional().isNumeric().withMessage('Experience must be a number'),

        body('salary').optional().isFloat({ min: 0 }).withMessage('Salary must be >= 0'),

        body('status').optional().isIn(['active', 'inactive']).withMessage('Invalid status'),

        /*
        CONTACT
        */

        body('contact.personal_email').optional().isEmail().withMessage('Invalid personal email'),

        body('contact.phone').optional().isNumeric().withMessage('Phone must be numeric'),

        body('contact.address').optional().trim(),
        body('contact.city').optional().trim(),
        body('contact.state').optional().trim(),
        body('contact.country').optional().trim(),

        validatorMiddleware,
      ]
    }

    case 'generateStaffSalary': {
      return [
        param('staffId').isMongoId().withMessage('Invalid staff id'),

        body('month')
          .notEmpty()
          .withMessage('Month is required')
          .toInt()
          .isInt({ min: 1, max: 12 })
          .withMessage('Month must be between 1 and 12'),

        body('year')
          .notEmpty()
          .withMessage('Year is required')
          .toInt()
          .isInt({ min: 2000, max: 2100 })
          .withMessage('Year must be between 2000 and 2100'),

        validatorMiddleware,
      ]
    }

    case 'getStaffSalaryHistory': {
      return [param('staffId').isMongoId().withMessage('Invalid staff id'), validatorMiddleware]
    }

    case 'getStaffSalaryInvoice': {
      return [
        param('staffId').isMongoId().withMessage('Invalid staff id'),
        param('salaryId').isMongoId().withMessage('Invalid salary id'),
        validatorMiddleware,
      ]
    }

    /*
    ==============================
    UPLOAD DOCUMENTS
    ==============================
    */

    case 'uploadDocuments': {
      return [
        param('id').isMongoId().withMessage('Invalid staff id'),

        body('type')
          .notEmpty()
          .withMessage('Document type is required')
          .isIn(['aadhar_card', 'pan_card', 'certificate'])
          .withMessage('Invalid document type'),

        body('file_url')
          .notEmpty()
          .withMessage('File url is required')
          .isURL()
          .withMessage('Invalid file url'),

        validatorMiddleware,
      ]
    }

    /*
    ==============================
    CHANGE PASSWORD
    ==============================
    */

    case 'changePassword': {
      return [
        body('newPassword')
          .notEmpty()
          .withMessage('New password is required')
          .isLength({ min: 8 })
          .withMessage('Password must be at least 8 characters')
          .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/)
          .withMessage('Password must contain uppercase, lowercase, number, and special character'),

        validatorMiddleware,
      ]
    }
  }
}
