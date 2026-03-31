const { body, param } = require('express-validator')
const { validatorMiddleware } = require('../../middleware/error.middleware')

module.exports.validate = (method) => {
  switch (method) {
    case 'addSession': {
      return [
        body('startDate').notEmpty().withMessage('Start date is required'),
        body('endDate').notEmpty().withMessage('End date is required'),
        validatorMiddleware,
      ]
    }
    case 'updateSession': {
      return [
        body('startDate').notEmpty().withMessage('Start date is required'),
        body('endDate').notEmpty().withMessage('End date is required'),
        validatorMiddleware,
      ]
    }
  }
}
