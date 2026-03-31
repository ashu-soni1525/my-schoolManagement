const User = require('./user.model')
const Role = require('./role.model')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
module.exports = {
  loginSuperAdminService: async ({ email, password }) => {
    try {
      // 1. Find user
      const user = await User.findOne({ email })

      if (!user) {
        return { success: false, message: 'Invalid email' }
      }

      // 2. Check super admin
      if (user.school_id !== null) {
        return { success: false, message: 'Not a Super Admin' }
      }

      // 3. Compare password
      const isMatch = await bcrypt.compare(password, user.password)

      if (!isMatch) {
        return { success: false, message: 'Invalid password' }
      }

      // 4. Get role
      const role = await Role.findOne({ userId: user._id })

      // 5. Generate tokens
      const accessToken = jwt.sign(
        {
          userId: user._id,
          role: role?.name || 'SUPER_ADMIN',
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
            // name: user.name,
            email: user.email,
            role: role?.name,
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
}
