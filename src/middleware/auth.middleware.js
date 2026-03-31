const jwt         = require('jsonwebtoken')

const SuperAdmin   = require('../modules/user/user.model')


// ─── Protect SuperAdmin routes ────────────────────────────────────────────────
const protectSuperAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access token missing or malformed.',
      })
    }

    const token = authHeader.split(' ')[1]

    let decoded
    try {
      decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)
   
    } catch (err) {
      const message =
        err.name === 'TokenExpiredError'
          ? 'Access token expired.'
          : 'Invalid access token.'
      return res.status(401).json({ success: false, message })
    }

    if (decoded.role !== 'SUPER_ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. SuperAdmin only.',
      })
    }

    const superAdmin = await SuperAdmin.findById(decoded._id)

    if (!superAdmin) {
      return res.status(401).json({
        success: false,
        message: 'SuperAdmin not found or account deactivated.',
      })
    }
// console.log(superAdmin,"wesdhux")
    req.user = superAdmin
    next()
  } catch (err) {
    next(err)
  }
}




const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authenticated.' })
    }
console.log(roles,req.user.role)
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Role '${req.user.role}' is not authorized to perform this action.`,
      })
    }

    next()
  }
}

module.exports = {  protectSuperAdmin, authorize}