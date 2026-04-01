const mongoose = require('mongoose')

// ─── Plan Config ──────────────────────────────────────────────────────────────
// Durations in days — lifetime = null (never expires)
const PLAN_DURATIONS = {
  yearly: 365,
  three_year: 1095, // 365 * 3
  lifetime: null,
}

const PLAN_LABELS = {
  yearly: 'Yearly Plan',
  three_year: '3 Year Plan',
  lifetime: 'Lifetime Plan',
}

// ─── Subscription Schema ──────────────────────────────────────────────────────
// One ACTIVE subscription per school at a time
// When renewed/upgraded → push old record to renewalHistory, update current
//
// Status flow:
//   active    → subscription running, full access
//   grace     → expired but within grace period (warning shown, limited access)
//   expired   → hard block — ALL panels blocked (401 on every request)
//   cancelled → manually cancelled by SuperAdmin

const subscriptionSchema = new mongoose.Schema(
  {
    // ── Scope ─────────────────────────────────────────────────────────────────
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
      unique: true, // ONE subscription document per school (updated in place)
      index: true,
    },

    // ── Plan ──────────────────────────────────────────────────────────────────
    plan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SubscriptionPlan',
      required: true,
    },

    // ── Dates ─────────────────────────────────────────────────────────────────
    startDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    // null for lifetime plan — never expires
    endDate: {
      type: Date,
      default: null,
    },

    // ── Grace Period ──────────────────────────────────────────────────────────
    // After expiry admin can still login for gracePeriodDays
    // After grace period ends → hard block on everything
    gracePeriodDays: {
      type: Number,
      default: 7,
    },
    gracePeriodEndDate: {
      type: Date,
      default: null,
    },

    // ── Status ────────────────────────────────────────────────────────────────
    status: {
      type: String,
      enum: ['active', 'grace', 'expired', 'cancelled', 'payment_pending', 'upcoming'],
      default: 'active',
      index: true,
    },

    // ── Pricing ───────────────────────────────────────────────────────────────
    amount: { type: Number, default: 0 },
    currency: { type: String, default: 'INR' },

    // ── Payment Info ──────────────────────────────────────────────────────────
    paymentMethod: {
      type: String,
      enum: ['manual', 'razorpay', 'stripe', 'bank_transfer', 'free'],
      default: 'manual',
    },
    razorpayOrderId: { type: String, sparse: true },
    razorpayPaymentId: { type: String },
    transactionId: { type: String, trim: true },
    // invoiceNumber: { type: String, trim: true },

    // ── Management ────────────────────────────────────────────────────────────
    activatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SuperAdmin' },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SuperAdmin' },
    cancelledAt: { type: Date },
    cancelReason: { type: String, trim: true },

    // ── Renewal History ───────────────────────────────────────────────────────
    // Every renewal/upgrade pushes the old plan details here
    // Full billing history in one document
    renewalHistory: [
      {
        plan: { type: String },
        startDate: { type: Date },
        endDate: { type: Date },
        amount: { type: Number },
        paymentMethod: { type: String },
        transactionId: { type: String },
        renewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'SuperAdmin' },
        renewedAt: { type: Date, default: Date.now },
        note: { type: String },
      },
    ],

    notes: { type: String, trim: true },
  },
  { timestamps: true }
)

// ── Indexes ───────────────────────────────────────────────────────────────────
subscriptionSchema.index({ status: 1, endDate: 1 }) // cron: find expiring subs
subscriptionSchema.index({ endDate: 1 })

// ── Virtual: isLifetime ───────────────────────────────────────────────────────
subscriptionSchema.virtual('isLifetime').get(function () {
  return this.plan === 'lifetime'
})

// ── Virtual: daysRemaining ────────────────────────────────────────────────────
subscriptionSchema.virtual('daysRemaining').get(function () {
  if (this.plan === 'lifetime') return Infinity
  if (!this.endDate) return 0
  const diff = new Date(this.endDate) - new Date()
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
})

// ── Virtual: isExpired (real-time check) ──────────────────────────────────────
subscriptionSchema.virtual('isExpired').get(function () {
  if (this.plan === 'lifetime') return false
  if (!this.endDate) return false
  return new Date() > new Date(this.endDate)
})

// ── Virtual: isInGrace ────────────────────────────────────────────────────────
subscriptionSchema.virtual('isInGrace').get(function () {
  if (!this.endDate || !this.gracePeriodEndDate) return false
  const now = new Date()
  return now > new Date(this.endDate) && now <= new Date(this.gracePeriodEndDate)
})

subscriptionSchema.set('toJSON', { virtuals: true })
subscriptionSchema.set('toObject', { virtuals: true })

// ── Static helpers ────────────────────────────────────────────────────────────
subscriptionSchema.statics.getPlanDuration = (plan) => PLAN_DURATIONS[plan]
subscriptionSchema.statics.getPlanLabel = (plan) => PLAN_LABELS[plan]
subscriptionSchema.statics.PLAN_DURATIONS = PLAN_DURATIONS
subscriptionSchema.statics.PLAN_LABELS = PLAN_LABELS

module.exports = mongoose.model('Subscription', subscriptionSchema)
module.exports.PLAN_DURATIONS = PLAN_DURATIONS
module.exports.PLAN_LABELS = PLAN_LABELS
