const {
  createSubscription,
  getAllSubscriptions,
  getSubscriptionBySchool,
  cancelSubscription,
  renewSubscription,
  //   cancelSubscription,
  //   syncExpiredSubscriptions,
  //   getSubscriptionBySchool,
  //   getAllSubscriptions,
  getExpiringSoon,
  syncExpiredSubscriptions,
  verifyPayment,
} = require('./subscription.service')
// const { responseData } = require('../../../utils/responseData')
const asyncHandler = require('../../utils/asyncHandler')
const { AppError } = require('../../utils/AppError')
const subscriptionplanModel = require('./subscriptionplan.model')
const { default: mongoose } = require('mongoose')

// ─── POST /api/v1/superadmin/subscriptions ────────────────────────────────────
// Assign subscription to a school for the first time
// Body: { schoolId, plan, amount?, paymentMethod?, transactionId?, invoiceNumber?, gracePeriodDays?, notes? }

const create = asyncHandler(async (req, res, next) => {
  const { plan, gracePeriodDays, notes } = req.body
  const schoolId = req.user.school_id

  if (!mongoose.Types.ObjectId.isValid(schoolId)) throw new AppError(409, 'Invalid School Id')

  if (!mongoose.Types.ObjectId.isValid(plan)) throw new AppError(409, 'Invalid Plan Id')

  const planData = await subscriptionplanModel.findById(plan).lean()

  if (!planData) throw new AppError(409, 'Plan does not exist')

  const { subscription, razorpayOrder } = await createSubscription({
    schoolId,
    plan: planData,
    amount: planData.price,
    paymentMethod: 'razorpay',
    // transactionId,
    gracePeriodDays,
    notes,
    superAdminId: req._id,
  })

  return res.status(201).json({
    status: 201,
    message: 'subscription created successfully',
    subscription,
    razorpayOrder,
  })
})

// // ─── PUT /api/v1/superadmin/subscriptions/:schoolId/renew ─────────────────────
// // Renew or upgrade subscription for a school
// // Body: { plan, amount?, paymentMethod?, transactionId?, notes? }
const renew = asyncHandler(async (req, res) => {
  const { plan, paymentMethod, transactionId, gracePeriodDays, notes } = req.body
  const schoolId = req.user.school_id

  if (!mongoose.Types.ObjectId.isValid(schoolId)) {
    throw new AppError(400, 'Invalid schoolId')
  }

  if (!plan) {
    return res.status(400).json(responseData('VALIDATION_ERROR', null, req, false))
  }

  const planData = await subscriptionplanModel.findById(plan).lean()

  if (!planData) throw new AppError(409, 'Plan does not exist')

  const { subscription, razorpayOrder } = await renewSubscription({
    schoolId,
    plan: planData,
    amount: planData.price,
    paymentMethod,
    transactionId,
    gracePeriodDays,
    notes,
    // superAdminId: req.user._id,
  })

  return res.status(201).json({
    status: 201,
    message: 'subscription created successfully',
    subscription,
    razorpayOrder,
  })
})

// ─── POST /api/v1/superadmin/subscriptions/verify-payment ────────────────────────
// Verify Razorpay payment and activate the subscription
// Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
// Response: { status, message, subscription }
//   - status: 200 (success), 400 (invalid signature or missing fields), 404 (subscription not found)
const verify = asyncHandler(async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    throw new AppError(400, 'Missing required payment verification fields')
  }

  const { subscription } = await verifyPayment({
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    razorpaySignature: razorpay_signature,
  })

  return res.status(200).json({
    status: 200,
    message: 'Payment verified and subscription activated',
    subscription,
  })
})

// // ─── PATCH /api/v1/superadmin/subscriptions/:schoolId/cancel ─────────────────
// // Cancel subscription — immediately blocks all school panels
// // Body: { reason? }
const cancel = asyncHandler(async (req, res, next) => {
  const subscription = await cancelSubscription({
    schoolId: req.params.schoolId,
    reason: req.body.reason,
    // superAdminId: req._id,
  })

  return res
    .status(200)
    .json({ status: 200, message: 'Subscription cancelled successfully.', subscription })
})

// // ─── GET /api/v1/superadmin/subscriptions ────────────────────────────────────
// // Get all subscriptions with filters
// // ?status=active&plan=yearly&search=springdale&page=1&limit=20
const getAll = async (req, res, next) => {
  try {
    const result = await getAllSubscriptions({ query: req.query })
    return res
      .status(200)
      .json({ status: 200, message: 'Subscription fetched successfully', result })
  } catch (err) {
    next(err)
  }
}

// // ─── GET /api/v1/superadmin/subscriptions/:schoolId ──────────────────────────
// // Get subscription details for a specific school (with renewal history)
const getBySchool = asyncHandler(async (req, res) => {
  let schoolId
  if (!req.params.schoolId) schoolId = req.user.school_id
  else schoolId = req.params.schoolId

  if (!mongoose.Types.ObjectId.isValid(schoolId)) throw new AppError(409, 'Invalid School Id')

  const subscription = await getSubscriptionBySchool(schoolId)
  return res
    .status(200)
    .json({ status: 200, message: 'Subscription fetched successfully', subscription })
})

// // ─── GET /api/v1/superadmin/subscriptions/expiring-soon ──────────────────────
// // Get subscriptions expiring in next N days (default 30)
// // ?days=30
const expiringSoon = async (req, res, next) => {
  try {
    const { days } = req.query
    const subs = await getExpiringSoon({ days: days || 30 })
    return res
      .status(200)
      .json(responseData('SUBSCRIPTIONS_FETCHED', { subscriptions: subs, count: subs.length }, req))
  } catch (err) {
    next(err)
  }
}

// // ─── POST /api/v1/superadmin/subscriptions/sync-expired ──────────────────────
// // Manually trigger sync of expired subscriptions
// // Normally called by cron job — but useful for testing
const syncExpired = async (req, res, next) => {
  try {
    const result = await syncExpiredSubscriptions()
    return res.status(200).json({ status: 200, message: 'SUBSCRIPTIONS_FETCHED', result })
  } catch (err) {
    next(err)
  }
}

module.exports = {
  create,
  getAll,
  getBySchool,
  cancel,
  expiringSoon,
  renew,
  syncExpired,
  verify,
}
