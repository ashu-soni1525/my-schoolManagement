const { AppError } = require('../../utils/AppError')
const asyncHandler = require('../../utils/asyncHandler')
const { loginSuperAdminService, changePassword } = require('./user.service')

module.exports = {
  login: async (req, res) => {
    try {
      const { email, password } = req.body

      // validation
      if (!email || !password) {
        return res.status(400).json({
          success: false,
          message: 'Email and password are required',
        })
      }

      const result = await loginSuperAdminService({ email, password })

      if (!result.success) {
        return res.status(400).json(result)
      }

      return res.status(200).json(result)
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      })
    }
  },

  changePassword: asyncHandler(async (req, res) => {
    const { oldPassword, newPassword, confirmPassword } = req.body
    const userId = req.user._id

    if (newPassword !== confirmPassword) throw new AppError(409, 'Confirm password does not match')

    await changePassword(userId, oldPassword, newPassword)

    res.status(200).json({
      status: 200,
      message: 'Password changed successfully',
    })
  }),
}
