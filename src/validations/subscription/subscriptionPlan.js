const { body, param } = require('express-validator')
const { validatorMiddleware } = require('../../middleware/error.middleware')

module.exports.validate = (method) => {
  switch (method) {
    case 'addPlan': {
      return [
        body('name').trim().notEmpty().withMessage('NAME_EMPTY'),
        body('price').trim().notEmpty().withMessage('PRICE_EMPTY'),
        body('duration_days').trim().notEmpty().withMessage('DURATION_EMPTY'),
        body('features').trim().notEmpty().withMessage('FEATURES_EMPTY'),
        validatorMiddleware,
      ]
    }
  }
}
