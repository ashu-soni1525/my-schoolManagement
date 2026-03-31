const jwt = require('jsonwebtoken')

// 🔐 ACCESS TOKEN (short life)
const generateAccessToken = (payload) => {
  return jwt.sign(payload, process.env.ACCESS_TOKEN_SECRET, {
    expiresIn: '7d',
  })
}

// 🔄 REFRESH TOKEN (long life)
const generateRefreshToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_SECRET_REFRESH, {
    expiresIn: '7d',
  })
}

module.exports = {
  generateAccessToken,
  generateRefreshToken,
}
