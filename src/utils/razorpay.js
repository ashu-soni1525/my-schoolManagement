const razorpay = require('../config/razorpay')
const crypto = require('node:crypto')

module.exports = {
  createOrder: async (amount, schoolId, plan) => {
    const data = await razorpay.orders.create({
      amount: amount * 100,
      currency: 'INR',
      receipt: `sub_${Date.now()}`,
      notes: { schoolId, plan },
    })

    return data
  },

  verifyRazorpaySignature: (body) => {
    return crypto.createHmac('sha256', process.env.RAZORPAY_API_SECRET).update(body).digest('hex')
  },
}
