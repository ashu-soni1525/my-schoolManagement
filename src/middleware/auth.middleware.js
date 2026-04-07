const jwt = require('jsonwebtoken')

const userModel = require('../modules/user/user.model')
const roleModel = require('../modules/user/role.model')

// ─── Protect SuperAdmin routes ────────────────────────────────────────────────
const protectSuperAdmin = async (req, res, next) => {
  try {
    // 1. Check Authorization Header
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access token missing or malformed.',
      })
    }

    // 2. Extract Token
    const token = authHeader.split(' ')[1]

    // 3. Verify Token
    let decoded
    try {
      decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)
    } catch (err) {
      const message =
        err.name === 'TokenExpiredError' ? 'Access token expired.' : 'Invalid access token.'
      return res.status(401).json({ success: false, message })
    }

    // 4. Find User
    const user = await userModel
      .findById(decoded.userId)
      .select('-password -school_id -refreshToken -accessToken -createdAt -updatedAt')

    if (!user && user) {
      return res.status(401).json({
        success: false,
        message: 'User not found.',
      })
    }

    // 5. Check Role (SUPER_ADMIN)
    const role = await roleModel.findById(user.roleId)

    if (!role || role.name !== 'SUPER_ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. SuperAdmin only.',
      })
    }
    req.user = user
    next()
  } catch (err) {
    next(err)
  }
}

const protectAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access token missing or malformed.',
      })
    }
    // 2. Extract Token
    const token = authHeader.split(' ')[1]

    // 3. Verify Token
    let decoded
    try {
      decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)
    } catch (err) {
      const message =
        err.name === 'TokenExpiredError' ? 'Access token expired.' : 'Invalid access token.'

      return res.status(401).json({ success: false, message })
    }

    // 4. Find User
    const user = await userModel
      .findById(decoded.userId)
      .select('-password -refreshToken -accessToken -createdAt -updatedAt')

    if (!user || user.status == 'inactive' || user.status == 'inactive') {
      return res.status(401).json({
        success: false,
        message: 'User not found or deactivated.',
      })
    }
    // 5. Check Role (ADMIN)
    const role = await roleModel.findById(user.roleId)

    if (!role || role.name !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin only.',
      })
    }
    req.user = user

    next()
  } catch (err) {
    next(err)
  }
}

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Not authenticated' })
    }

    const token = authHeader.split(' ')[1]

    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)

    const user = await userModel
      .findById(decoded.userId)
      .select('_id roleId school_id status')
      .lean()

    if (!user || user.status === 'inactive') {
      return res.status(401).json({ message: 'Invalid user' })
    }

    const role = await roleModel.findById(user.roleId)
    console.log(role, 'role') // Debugging line to check role retrieval
    if (!role) {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      })
    }

    req.user = {
      id: user._id,
      roleId: user.roleId,
      school_id: user.school_id,
      role: role.name,
    }

    next()
  } catch (err) {
    next(err)
  }
}

const authorizeRoles = (...allowedRoles) => {
  return async (req, res, next) => {
    const role = await roleModel.findById(req.user.roleId)

    if (!role || !allowedRoles.includes(role.name)) {
      return res.status(403).json({
        message: `Access denied ${role.name}`,
      })
    }

    req.user.role = role.name
    next()
  }
}

module.exports = { protectSuperAdmin, protectAdmin, authenticate, authorizeRoles }
