const { validationResult } = require('express-validator')

module.exports = {
  validatorMiddleware: (req, res, next) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(500).json({ status: 500, message: errors.errors[0].msg })
    } else {
      next()
    }
  },
}
