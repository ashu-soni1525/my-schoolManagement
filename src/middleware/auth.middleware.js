const jwt = require('jsonwebtoken')

const SuperAdmin = require('../modules/user/user.model')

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
      console.log(decoded, 'decoded token')
    } catch (err) {
      const message =
        err.name === 'TokenExpiredError' ? 'Access token expired.' : 'Invalid access token.'
      return res.status(401).json({ success: false, message })
    }

    if (decoded.role !== 'SUPER_ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. SuperAdmin only.',
      })
    }

    const superAdmin = await SuperAdmin.findById(decoded.userId)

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

module.exports = { protectSuperAdmin }
