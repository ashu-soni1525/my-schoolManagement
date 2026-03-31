const { body, param } = require('express-validator')
const { validatorMiddleware } = require('../../middleware/error.middleware')

module.exports.validate = (method) => {
  switch (method) {
    case 'createRole': {
      return [
        body('name')
          .trim()
          .notEmpty()
          .withMessage('Role name is required')
          .isLength({ min: 2 })
          .withMessage('Role name must be at least 2 characters')
          .matches(/^[A-Za-z_ ]+$/)
          .withMessage('Role name must contain only letters'),

        validatorMiddleware,
      ]
    }
    case 'updateRole': {
      return [
        body('name')
          .optional()
          .trim()
          .notEmpty()
          .withMessage('Role name cannot be empty')
          .isLength({ min: 2 })
          .withMessage('Role name must be at least 2 characters')
          .matches(/^[A-Za-z_ ]+$/)
          .withMessage('Role name must contain only letters'),

        validatorMiddleware,
      ]
    }
  }
}
