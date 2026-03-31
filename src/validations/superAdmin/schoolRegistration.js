const { body } = require('express-validator')
const { validatorMiddleware } = require('../../middleware/error.middleware')

module.exports.validate = (method) => {
  switch (method) {

    case 'addSchool': {
      return [

        body('name')
          .trim()
          .notEmpty()
          .withMessage('Name is required'),

        body('email')
          .trim()
          .notEmpty()
          .withMessage('Email is required')
          .isEmail()
          .withMessage('Invalid email format'),

        body('phone')
          .notEmpty()
          .withMessage('Phone is required')
          .isMobilePhone()
          .withMessage('Invalid phone number'),

        body('address')
          .trim()
          .notEmpty()
          .withMessage('Address is required'),

        body('adminName')
          .trim()
          .notEmpty()
          .withMessage('Admin name is required'),

        body('adminEmail')
          .trim()
          .notEmpty()
          .withMessage('Admin email is required')
          .isEmail()
          .withMessage('Invalid admin email'),

        body('adminPhone')
          .notEmpty()
          .withMessage('Admin phone is required')
          .isMobilePhone()
          .withMessage('Invalid admin phone'),

        validatorMiddleware
      ]
    }

  }
}