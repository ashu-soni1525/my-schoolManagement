const { body, param } = require('express-validator')
const { validatorMiddleware } = require('../../middleware/error.middleware')

module.exports.validate = (method) => {
  switch (method) {
    case 'addPlan': {
      return [
        body('name').trim().notEmpty().withMessage('Name must not be empty'),
        body('price').trim().notEmpty().withMessage('Price must not be empty'),
        body('duration_days').trim().notEmpty().withMessage('Duration must not be empty'),
        body('features').trim().notEmpty().withMessage('Features must not be empty'),
        validatorMiddleware,
      ]
    }
    case 'updatePlan': {
      return [
        body('name').trim().notEmpty().withMessage('Name must not be empty'),
        body('price').trim().notEmpty().withMessage('Price must not be empty'),
        body('duration_days').trim().notEmpty().withMessage('Duration must not be empty'),
        body('features').trim().notEmpty().withMessage('Features must not be empty'),
        validatorMiddleware,
      ]
    }
  }
}
