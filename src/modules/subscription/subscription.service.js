// const Subscription              = require('../../../models/Subscription.model')
// const School                    = require('../../../models/School.model')
// const { PLAN_DURATIONS }        = require('../../../models/Subscription.model')

const { default: mongoose } = require('mongoose')
const crypto = require('node:crypto')
// const SchoolModel = require('../../../central-db/models/School.model')
// const SubscriptionModel = require('../../../central-db/models/Subscription.model')
const { createOrder, verifyRazorpaySignature } = require('../../utils/razorpay')
const { AppError } = require('../../utils/AppError')
const schoolModel = require('../super-admin/school.model')
const subscriptionModel = require('./subscription.model')

// ─── Helper: calculate endDate from plan ──────────────────────────────────────
// const calculateEndDate = (plan, fromDate = new Date()) => {
//   const days = SubscriptionModel.PLAN_DURATIONS[plan]
//   if (!days) return null   // lifetime

//   const end = new Date(fromDate)
//   end.setDate(end.getDate() + days)
//   return end
// }

// // ─── Helper: calculate grace period end ──────────────────────────────────────
// const calculateGraceEnd = (endDate, gracePeriodDays = 7) => {
//   if (!endDate) return null
//   const grace = new Date(endDate)
//   grace.setDate(grace.getDate() + gracePeriodDays)
//   return grace
// }

// // ─── Helper: sync School model subscription fields ────────────────────────────
// // Keeps School.subscriptionStatus in sync for fast middleware checks
// const syncSchoolSubscription = async (schoolId, subscription) => {
//   await SchoolModel.findByIdAndUpdate(schoolId, {
//     subscriptionId:     subscription._id,
//     subscriptionStatus: subscription.status,
//     subscriptionEndDate: subscription.endDate,
//   })
// }

// ══════════════════════════════════════════════════════════════════════════════
// CREATE — Assign subscription to school for first time
// Called by SuperAdmin when registering a new school or activating one
// ══════════════════════════════════════════════════════════════════════════════
// const createSubscription = async ({
//   schoolId,
//   plan,
//   amount,
//   paymentMethod,
//   transactionId,
//   invoiceNumber,
//   gracePeriodDays,
//   notes,
//   superAdminId,
// }) => {
//   // Validate school exists
//   const school = await SchoolModel.findById(schoolId)
//   if (!school) {
//     const err = new Error('School not found.')
//     err.statusCode = 404
//     throw err
//   }

//   // Block if active subscription already exists
//   const existing = await SubscriptionModel.findOne({
//     schoolId,
//     status: { $in: ['active', 'grace'] },
//   })

//   if (existing) {
//     const err = new Error('School already has an active subscription. Use renew or upgrade instead.')
//     err.statusCode = 409
//     throw err
//   }

//   const startDate       = new Date()
//   const endDate         = calculateEndDate(plan, startDate)
//   const graceDays       = gracePeriodDays ?? 7
//   const gracePeriodEnd  = endDate ? calculateGraceEnd(endDate, graceDays) : null

//   // Upsert: update existing doc or create new one
//   const subscription = await SubscriptionModel.findOneAndUpdate(
//     { schoolId },
//     {
//       schoolId,
//       plan,
//       startDate,
//       endDate,
//       gracePeriodDays:    graceDays,
//       gracePeriodEndDate: gracePeriodEnd,
//       status:             'active',
//       amount:             amount        || 0,
//       currency:           'INR',
//       paymentMethod:      paymentMethod || 'manual',
//       transactionId:      transactionId || null,
//       invoiceNumber:      invoiceNumber || null,
//       activatedBy:        superAdminId,
//       cancelledBy:        null,
//       cancelledAt:        null,
//       cancelReason:       null,
//       notes:              notes || null,
//     },
//     { upsert: true, new: true, setDefaultsOnInsert: true }
//   )

//   // Sync quick-access fields on School
//   await syncSchoolSubscription(schoolId, subscription)

//   return subscription.populate('schoolId', 'name email phone')
// }

const PLAN_DURATIONS = {
  yearly: 365,
  three_year: 1095,
  lifetime: null,
}

const calculateEndDate = (plan, fromDate = new Date()) => {
  const days = Number(plan)

  if (days === null) return null

  const end = new Date(fromDate)
  end.setDate(end.getDate() + days)

  return end
}

// ─────────────────────────────────────────────
// Helper: grace period
// ─────────────────────────────────────────────
const calculateGraceEnd = (endDate, graceDays = 7) => {
  if (!endDate) return null

  const grace = new Date(endDate)
  grace.setDate(grace.getDate() + graceDays)

  return grace
}

// ─────────────────────────────────────────────
// Sync school subscription fields
// ─────────────────────────────────────────────
const syncSchoolSubscription = async (schoolId, subscription) => {
  await schoolModel.findByIdAndUpdate(schoolId, {
    subscriptionId: subscription._id,
    subscriptionStatus: subscription.status,
    subscriptionEndDate: subscription.endDate,
  })
}

// ─────────────────────────────────────────────
// Create Subscription
// ─────────────────────────────────────────────
const createSubscription = async ({
  schoolId,
  plan,
  amount,
  paymentMethod,
  transactionId,
  gracePeriodDays,
  notes,
  superAdminId,
}) => {
  // Check school
  const school = await schoolModel.findById(schoolId)
  if (!school) throw new AppError(404, 'School not found')
  if (!school.isActive) throw new AppError(403, 'School is disabled')

  // Look for active/grace or pending subscriptions in one query
  const existing = await subscriptionModel.findOne({
    schoolId,
    status: { $in: ['active', 'grace', 'payment_pending'] },
  })

  console.log('existing', existing)

  if (existing) {
    if (existing.status === 'payment_pending') {
      // Return the existing pending order so frontend can retry
      throw new AppError(409, 'A payment is already pending. Please complete the existing payment.')
    }
    // Active or grace
    throw new AppError(409, 'School already has an active subscription')
  }

  let subscription = await subscriptionModel.findOne({ schoolId })

  const startDate = new Date()
  const endDate = calculateEndDate(plan.duration_days, startDate)
  const graceDays = gracePeriodDays ?? 7
  const gracePeriodEnd = calculateGraceEnd(endDate, graceDays)

  const razorpayOrder = await createOrder(amount, schoolId, plan.name)

  const updateData = {
    plan,
    startDate,
    endDate,
    gracePeriodDays: graceDays,
    gracePeriodEndDate: gracePeriodEnd,
    status: 'payment_pending',
    amount: amount || 0,
    currency: 'INR',
    paymentMethod: paymentMethod || 'manual',
    transactionId: transactionId || null,
    activatedBy: superAdminId,
    notes: notes || null,
    razorpayOrderId: razorpayOrder.id,
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
  }

  if (subscription) {
    subscription.renewalHistory.push({
      plan: subscription.plan,
      startDate: subscription.startDate,
      endDate: subscription.endDate,
      amount: subscription.amount,
      paymentMethod: subscription.paymentMethod,
      transactionId: subscription.transactionId,
      renewedBy: superAdminId,
      renewedAt: new Date(),
      note: notes || `New purchase after ${subscription.status}`,
    })

    Object.assign(subscription, updateData)
    await subscription.save()
  } else {
    subscription = await subscriptionModel.create({
      schoolId,
      ...updateData,
      renewalHistory: [],
    })
  }

  await subscription.populate('schoolId', 'name email phone')
  return { subscription, razorpayOrder }
}

// ══════════════════════════════════════════════════════════════════════════════
// RENEW — Extend subscription (same or different plan)
// Pushes current plan to renewalHistory, then updates dates
// ══════════════════════════════════════════════════════════════════════════════
const renewSubscription = async ({
  schoolId,
  plan,
  amount,
  paymentMethod,
  transactionId,
  gracePeriodDays,
  notes,
  superAdminId,
}) => {
  const existingSubscription = await subscriptionModel.findOne({ schoolId })
  if (!existingSubscription) {
    const school = await schoolModel.findById(schoolId)
    if (!school) throw new AppError(404, 'School not found')
    if (!school.isActive) throw new AppError(403, 'School is disabled')

    const startDate = new Date()
    const endDate = calculateEndDate(plan.duration_days, startDate)
    const graceDays = gracePeriodDays ?? 7
    const gracePeriodEnd = endDate ? calculateGraceEnd(endDate, graceDays) : null

    const razorpayOrder = await createOrder(amount, schoolId, plan.name)

    const newSubscription = new subscriptionModel({
      schoolId,
      plan,
      startDate,
      endDate,
      gracePeriodDays: graceDays,
      gracePeriodEndDate: gracePeriodEnd,
      status: 'payment_pending',
      amount: amount || 0,
      razorpayOrderId: razorpayOrder.id,
      currency: 'INR',
      paymentMethod: paymentMethod || 'manual',
      transactionId: transactionId || null,
      activatedBy: superAdminId,
      notes: notes || null,
      renewalHistory: [], // empty history for new subscription
    })

    await newSubscription.save()
    await newSubscription.populate('schoolId', 'name email phone')

    return { subscription: newSubscription, razorpayOrder }
  }

  const school = await schoolModel.findById(schoolId)
  if (!school) throw new AppError(404, 'School not found')
  if (!school.isActive) throw new AppError(403, 'School is disabled')

  const subscription = await subscriptionModel.findOne({ schoolId })
  if (!subscription) {
    throw new AppError(404, 'No subscription found. Use create instead.')
  }

  if (subscription.status === 'payment_pending') {
    throw new AppError(409, 'A payment is already pending. Please complete or cancel it.')
  }
  if (subscription.status === 'upcoming') {
    throw new AppError(409, 'Already have an upcoming subscription.')
  }

  const razorpayOrder = await createOrder(amount, schoolId, plan.name)

  subscription.renewalHistory.push({
    plan: subscription.plan,
    startDate: subscription.startDate,
    endDate: subscription.endDate,
    amount: subscription.amount,
    paymentMethod: subscription.paymentMethod,
    transactionId: subscription.transactionId,
    renewedBy: superAdminId,
    renewedAt: new Date(),
    note: notes || `Renewed/upgraded to ${plan.name} plan`,
  })

  const startDate = new Date(subscription.endDate)
  const endDate = calculateEndDate(plan.duration_days, startDate)
  const graceDays = gracePeriodDays ?? subscription.gracePeriodDays ?? 7
  const gracePeriodEnd = endDate ? calculateGraceEnd(endDate, graceDays) : null

  subscription.plan = plan
  subscription.startDate = startDate
  subscription.endDate = endDate
  subscription.gracePeriodDays = graceDays
  subscription.gracePeriodEndDate = gracePeriodEnd
  subscription.status = 'payment_pending'
  subscription.amount = amount || 0
  subscription.razorpayOrderId = razorpayOrder.id
  subscription.currency = 'INR'
  subscription.paymentMethod = paymentMethod || 'manual'
  subscription.transactionId = transactionId || null
  subscription.activatedBy = superAdminId
  subscription.cancelledBy = null
  subscription.cancelledAt = null
  subscription.cancelReason = null
  subscription.notes = notes || null

  await subscription.save()

  // Sync school model
  // await syncSchoolSubscription(schoolId, subscription)

  subscription.populate('schoolId', 'name email phone')

  return { subscription, razorpayOrder }
}

// ─────────────────────────────────────────────
// Verify Subscription Payment
// ─────────────────────────────────────────────
const verifyPayment = async ({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) => {
  const subscription = await subscriptionModel.findOne({ razorpayOrderId })
  if (!subscription) {
    throw new AppError(404, 'Subscription not found for this order')
  }

  if (subscription.status === 'active') {
    await subscription.populate('schoolId', 'name email phone')
    return { subscription }
  }

  const body = `${razorpayOrderId}|${razorpayPaymentId}`
  const expectedSignature = verifyRazorpaySignature(body)

  if (expectedSignature !== razorpaySignature) {
    throw new AppError(400, 'Invalid payment signature')
  }

  if (subscription.startDate > new Date()) subscription.status = 'upcoming'
  else subscription.status = 'active'
  subscription.razorpayPaymentId = razorpayPaymentId
  subscription.transactionId = razorpayPaymentId
  subscription.paymentMethod = 'razorpay'
  await subscription.save()

  await syncSchoolSubscription(subscription.schoolId, subscription)

  await subscription.populate('schoolId', 'name email phone')
  return { subscription }
}

// // ══════════════════════════════════════════════════════════════════════════════
// // CANCEL — Manually cancel a school's subscription
// // Immediately blocks all panels
// // ══════════════════════════════════════════════════════════════════════════════
const cancelSubscription = async ({ schoolId, reason, superAdminId }) => {
  const subscription = await subscriptionModel.findOne({ schoolId })

  if (!subscription) {
    throw new AppError(404, 'Subscription not found')
  }

  subscription.status = 'cancelled'
  // subscription.cancelledBy = superAdminId
  subscription.cancelledAt = new Date()
  subscription.cancelReason = reason || 'Cancelled by SuperAdmin'
  await subscription.save()

  // Sync school model — this makes middleware block immediately
  await schoolModel.findByIdAndUpdate(schoolId, {
    subscriptionStatus: 'cancelled',
  })

  return subscription
}

// ══════════════════════════════════════════════════════════════════════════════
// UPDATE STATUS — Cron job calls this to mark expired subscriptions
// Run daily via node-cron or similar
// ══════════════════════════════════════════════════════════════════════════════
const syncExpiredSubscriptions = async () => {
  const now = new Date()

  // Find all subscriptions that need status change
  const subsToUpdate = await subscriptionModel.find({
    status: { $in: ['active', 'grace'] },
    endDate: { $ne: null, $lt: now },
  })

  if (!subsToUpdate.length) return { processed: 0, updated: 0 }

  const bulkSubOps = []
  const schoolBulkOps = []

  for (const sub of subsToUpdate) {
    const isInGrace = sub.gracePeriodEndDate && now <= new Date(sub.gracePeriodEndDate)
    const newStatus = isInGrace ? 'grace' : 'expired'

    if (sub.status !== newStatus) {
      bulkSubOps.push({
        updateOne: {
          filter: { _id: sub._id },
          update: { $set: { status: newStatus } },
        },
      })

      schoolBulkOps.push({
        updateOne: {
          filter: { _id: sub.schoolId },
          update: { $set: { subscriptionStatus: newStatus } },
        },
      })
    }
  }

  if (bulkSubOps.length) {
    await subscriptionModel.bulkWrite(bulkSubOps)
  }
  if (schoolBulkOps.length) {
    await schoolModel.bulkWrite(schoolBulkOps)
  }

  return {
    processed: subsToUpdate.length,
    updated: bulkSubOps.length,
  }
}

// // ══════════════════════════════════════════════════════════════════════════════
// // GET — SuperAdmin queries
// // ══════════════════════════════════════════════════════════════════════════════
const getSubscriptionBySchool = async (schoolId) => {
  const subscription = await subscriptionModel
    .findOne({ schoolId })
    .populate('schoolId', 'name email phone')
    .populate({
      path: 'plan',
      select: 'name price duration_days features status',
    })

  if (!subscription) {
    throw new AppError(404, 'No subscription found for this school.')
  }

  return subscription
}

const getAllSubscriptions = async ({ query }) => {
  const { page = 1, limit = 20, status, plan, search } = query

  const skip = (page - 1) * limit

  let schoolIds = null
  if (search) {
    const schools = await SchoolModel.find({
      $or: [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ],
    }).select('_id')
    schoolIds = schools.map((s) => s._id)
    if (schoolIds.length === 0) {
      return {
        subscriptions: [],
        pagination: {
          total: 0,
          page: Number(page),
          limit: Number(limit),
          totalPages: 0,
        },
        summary: {
          total: 0,
          active: 0,
          grace: 0,
          expired: 0,
          cancelled: 0,
        },
      }
    }
  }

  const baseMatch = {}
  if (plan) baseMatch.plan = plan
  if (schoolIds) baseMatch.schoolId = { $in: schoolIds }

  const pipeline = [
    { $match: baseMatch },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 },
            },
          },
        ],
        totalCount: [{ $match: status ? { status } : {} }, { $count: 'count' }],
        data: [
          { $match: status ? { status } : {} },
          { $sort: { createdAt: -1 } },
          { $skip: skip },
          { $limit: Number(limit) },
          {
            $lookup: {
              from: 'schools',
              localField: 'schoolId',
              foreignField: '_id',
              as: 'schoolId',
            },
          },
          { $unwind: '$schoolId' },
          {
            $lookup: {
              from: 'superadmins',
              localField: 'activatedBy',
              foreignField: '_id',
              as: 'activatedBy',
            },
          },
          { $unwind: { path: '$activatedBy', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: 1,
              schoolId: {
                _id: '$schoolId._id',
                name: '$schoolId.name',
                email: '$schoolId.email',
                phone: '$schoolId.phone',
                isActive: '$schoolId.isActive',
              },
              plan: 1,
              startDate: 1,
              endDate: 1,
              gracePeriodDays: 1,
              gracePeriodEndDate: 1,
              status: 1,
              amount: 1,
              currency: 1,
              paymentMethod: 1,
              transactionId: 1,
              activatedBy: {
                _id: '$activatedBy._id',
                name: '$activatedBy.name',
                email: '$activatedBy.email',
              },
              cancelledBy: 1,
              cancelledAt: 1,
              cancelReason: 1,
              renewalHistory: 1,
              notes: 1,
              createdAt: 1,
              updatedAt: 1,
            },
          },
        ],
      },
    },
  ]

  const result = await subscriptionModel.aggregate(pipeline)
  const { summary = [], totalCount = [], data = [] } = result[0] || {}

  // Compute summary counts
  const summaryCounts = {
    active: 0,
    grace: 0,
    expired: 0,
    cancelled: 0,
    payment_pending: 0,
  }
  summary.forEach((item) => {
    if (summaryCounts.hasOwnProperty(item._id)) {
      summaryCounts[item._id] = item.count
    }
  })
  const summaryTotal = Object.values(summaryCounts).reduce((sum, cnt) => sum + cnt, 0)

  const listTotal = totalCount[0]?.count || 0

  const enriched = data.map((sub) => {
    const daysRemaining = (() => {
      if (sub.plan === 'lifetime') return Infinity
      if (!sub.endDate) return 0
      const diff = new Date(sub.endDate) - new Date()
      return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
    })()
    const isExpired = (() => {
      if (sub.plan === 'lifetime') return false
      if (!sub.endDate) return false
      return new Date() > new Date(sub.endDate)
    })()
    const isInGrace = (() => {
      if (!sub.endDate || !sub.gracePeriodEndDate) return false
      const now = new Date()
      return now > new Date(sub.endDate) && now <= new Date(sub.gracePeriodEndDate)
    })()
    return {
      ...sub,
      daysRemaining,
      isExpired,
      isInGrace,
      isLifetime: sub.plan === 'lifetime',
    }
  })

  return {
    subscriptions: enriched,
    pagination: {
      total: listTotal,
      page: Number(page),
      limit: Number(limit),
      totalPages: Math.ceil(listTotal / limit),
    },
    summary: {
      total: summaryTotal,
      active: summaryCounts.active,
      grace: summaryCounts.grace,
      expired: summaryCounts.expired,
      cancelled: summaryCounts.cancelled,
    },
  }
}

// // Subscriptions expiring in next N days — for SuperAdmin dashboard alerts
const getExpiringSoon = async ({ days = 30 }) => {
  const now = new Date()
  const future = new Date()
  future.setDate(future.getDate() + Number(days))

  const subs = await SubscriptionModel.find({
    status: 'active',
    plan: { $ne: 'lifetime' },
    endDate: { $gte: now, $lte: future },
  })
    .populate('schoolId', 'name email phone')
    .sort({ endDate: 1 })

  return subs.map((sub) => ({
    ...sub.toJSON(),
    daysRemaining: Math.ceil((new Date(sub.endDate) - now) / (1000 * 60 * 60 * 24)),
  }))
}

module.exports = {
  createSubscription,
  renewSubscription,
  cancelSubscription,
  syncExpiredSubscriptions,
  getSubscriptionBySchool,
  getAllSubscriptions,
  getExpiringSoon,
  verifyPayment,
}
