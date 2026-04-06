const User = require('./user.model')
const Role = require('./role.model')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const { schoolDoc } = require('../../utils/cloudinary/docUpload')
module.exports = {
  loginSuperAdminService: async ({ email, password }) => {
    try {
      // 1. Find user
      const user = await User.findOne({ email })
      // console.log(user, 'user found')
      if (!user) {
        return { success: false, message: 'Invalid email' }
      }
      // console.log(user, 'user after email check')

      // 3. Compare password
      // console.log(password, user.password, 'comparing passwords')
      const isMatch = await bcrypt.compare(password, user.password)
      // console.log(isMatch, 'password match result')
      if (!isMatch) {
        return { success: false, message: 'Invalid password' }
      }

      // 4. Get role
      const role = await Role.findById({ _id: user.roleId })
      // console.log(role, 'user role')
      // 5. Generate tokens
      const accessToken = jwt.sign(
        {
          userId: user._id,
          role: role?.name,
          // school_id:user?.school_id
        },
        process.env.ACCESS_TOKEN_SECRET,
        { expiresIn: '7d' } // short life
      )

      const refreshToken = jwt.sign(
        {
          userId: user._id,
        },
        process.env.JWT_SECRET_REFRESH,
        { expiresIn: '7d' } // long life
      )

      // 6. Save refresh token in DB
      user.accessToken = accessToken
      user.refreshToken = refreshToken
      await user.save()

      return {
        success: true,
        message: 'Login successful',
        data: {
          accessToken,
          refreshToken,
          user: {
            id: user._id,
            email: user.email,
            role: role?.name,
            school_id: user?.school_id,
            // role: role?.name || "SUPER_ADMIN"
          },
        },
      }
    } catch (error) {
      return {
        success: false,
        message: error.message,
      }
    }
  },

  changePassword: async (userId, oldPassword, newPassword) => {
    if (!oldPassword || !newPassword) {
      throw new AppError(400, 'Old password and new password are required')
    }
    if (newPassword.length < 6) {
      throw new AppError(400, 'New password must be at least 6 characters')
    }

    const user = await User.findById(userId)
    if (!user) {
      throw new AppError(404, 'User not found')
    }

    const isMatch = await bcrypt.compare(oldPassword, user.password)
    if (!isMatch) {
      throw new AppError(401, 'Old password is incorrect')
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12)

    user.password = hashedPassword
    await user.save()

    return { message: 'Password changed successfully' }
  },
}
