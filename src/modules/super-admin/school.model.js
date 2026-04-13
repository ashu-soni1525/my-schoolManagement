const mongoose = require('mongoose')
const schoolSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    phone: { type: String, required: true, unique: true },
    address: { type: String },

    isActive: { type: Boolean, default: true },
    subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription', default: null },
    subscriptionStatus: { type: String, default: null },
    subscriptionEndDate: { type: Date, default: null },
    registeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SuperAdmin' },
  },
  { timestamps: true }
)

module.exports = mongoose.model('School', schoolSchema)
