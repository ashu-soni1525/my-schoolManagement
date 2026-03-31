class AppError extends Error {
  constructor(statusCode, message) {
    super(message)
    this.message = message
    this.statusCode = statusCode
    this.isOperational = true
  }
}

class OtpError extends AppError {
  constructor() {
    super('OTP_FAILED', 500)
  }
}

module.exports = { AppError, OtpError }
