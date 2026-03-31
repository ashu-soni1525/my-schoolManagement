const mongoose = require('mongoose')

const subscriptionPlanSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    price: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    duration_days: {
      type: String,
      required: true,
    },

    features: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
)

//  Unique email index
module.exports = mongoose.model('SubscriptionPlan', subscriptionPlanSchema)
