const User = require('./user.model')
const Role = require('./role.model')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const { adminProfile } = require('./user.controller')
const { default: mongoose } = require('mongoose')
const { AppError } = require('../../utils/AppError')

const escapeRegex = (str) => {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
module.exports = {
  loginSuperAdminService: async ({ email, password }) => {
    try {
      // 1. Find user
      const user = await User.findOne({ email })
      if (!user) {
        return { success: false, message: 'Invalid email' }
      }

      // 3. Compare password
      const isMatch = await bcrypt.compare(password, user.password)
      if (!isMatch) {
        return { success: false, message: 'Invalid password' }
      }

      // 4. Get role
      const role = await Role.findById({ _id: user.roleId })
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

  getUsersBySchoolService: async ({ schoolId, page, limit, filters }) => {
    const validPage = Math.max(1, parseInt(page) || 1)
    const validLimit = Math.min(100, Math.max(1, parseInt(limit) || 10))
    const skip = (validPage - 1) * validLimit

    const allowedStatuses = ['active', 'inactive', 'blocked']
    if (filters.status && !allowedStatuses.includes(filters.status)) {
      throw new AppError(400, 'Invalid status filter. Allowed: active, inactive, blocked')
    }

    const query = { school_id: schoolId }

    if (filters.name) {
      const escaped = escapeRegex(filters.name)
      query.name = { $regex: escaped, $options: 'i' }
    }
    if (filters.email) {
      const escaped = escapeRegex(filters.email)
      query.email = { $regex: escaped, $options: 'i' }
    }
    if (filters.phone) {
      const phoneNum = Number(filters.phone)
      if (isNaN(phoneNum)) {
        throw new AppError(400, 'Phone filter must be a number')
      }
      query.phone = phoneNum
    }
    if (filters.status) {
      query.status = filters.status
    }

    if (filters.role) {
      const roleRegex = new RegExp(`^${escapeRegex(filters.role)}$`, 'i')
      const roles = await Role.find({ name: roleRegex }).select('_id').lean().maxTimeMS(1000)

      const roleIds = roles.map((r) => r._id)
      if (roleIds.length === 0) {
        return {
          message: 'Invalid role',
          users: [],
          pagination: {
            currentPage: validPage,
            totalPages: 0,
            totalItems: 0,
            itemsPerPage: validLimit,
          },
        }
      }
      query.roleId = { $in: roleIds }
    }

    const [users, totalCount] = await Promise.all([
      User.find(query)
        .select('_id name email phone status roleId')
        .populate({
          path: 'roleId',
          model: Role,
          select: '_id name',
        })
        .skip(skip)
        .limit(validLimit)
        .sort({ createdAt: -1 })
        .lean()
        .maxTimeMS(5000),
      User.countDocuments(query).maxTimeMS(2000),
    ])

    const transformedUsers = users.map((user) => ({
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      status: user.status,
      roleId: user.roleId?._id || null,
      role: user.roleId?.name || null,
    }))

    return {
      message: 'Users fetched',
      users: transformedUsers,
      pagination: {
        currentPage: validPage,
        totalPages: Math.ceil(totalCount / validLimit),
        totalItems: totalCount,
        itemsPerPage: validLimit,
      },
    }
  },
  adminProfile: async (userId, schoolId) => {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      throw new AppError(409, 'Invalid userId')
    }

    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(409, 'Invalid schoolId')
    }

    const adminProfile = await User.findById(userId)
      .populate('school_id', 'name email phone')
      .select('school_id roleId phone name email status createdAt')
      .lean()

    return adminProfile
  },
}
