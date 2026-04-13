// ─── subscriptionGuard ────────────────────────────────────────────────────────
//
// Runs on EVERY school-scoped route AFTER auth middleware
// auth middleware attaches req.schoolId from JWT
//
// Flow:
//   1. Read School.subscriptionStatus (fast — single indexed field)
//   2. If 'active'    → pass through immediately
//   3. If 'lifetime'  → pass through (checked via Subscription)
//   4. If 'grace'     → pass through but attach warning to req
//   5. If 'expired'   → 403 block everything
//   6. If 'cancelled' → 403 block everything
//   7. If 'none'      → 403 block everything
//
// On-the-fly expiry sync:
//   Even if cron hasn't run yet, this middleware checks the actual date
//   and updates School.subscriptionStatus if it finds a discrepancy
//   This means expiry is always accurate to the minute

const subscriptionModel = require('../modules/subscription/subscription.model')
const schoolModel = require('../modules/super-admin/school.model')
const { AppError } = require('../utils/AppError')

const subscriptionGuard = async (req, res, next) => {
  try {
    if (req.user?.role == 'SUPER_ADMIN') next()
    const schoolId = req.user?.school_id
    if (!schoolId) {
      throw new AppError(401, 'School context missing.')
    }

    // Check school existence and active status
    const school = await schoolModel.findById(schoolId).select('isActive').lean()
    if (!school) {
      throw new AppError(404, 'School not found.')
    }
    if (!school.isActive) {
      throw new AppError(
        403,
        'Your school account has been deactivated. Please contact platform support.'
      )
    }

    // Get the current subscription
    const subscription = await subscriptionModel.findOne({ schoolId }).lean()
    if (!subscription) {
      throw new AppError(
        403,
        'No active subscription found for this school. Please contact platform support to activate your subscription.'
      )
    }

    const now = new Date()
    let status = subscription.status
    let endDate = subscription.endDate
    let gracePeriodEndDate = subscription.gracePeriodEndDate

    // ── On‑the‑fly expiry check ──────────────────────────────────────────────
    if (status === 'active' && endDate && new Date(endDate) < now) {
      // Check if within grace period
      if (gracePeriodEndDate && now <= new Date(gracePeriodEndDate)) {
        status = 'grace'
      } else {
        status = 'expired'
      }

      // Fire‑and‑forget updates to sync the database
      subscriptionModel.updateOne({ _id: subscription._id }, { $set: { status } }).exec()
      // Optionally update school denormalized status
      schoolModel.updateOne({ _id: schoolId }, { $set: { subscriptionStatus: status } }).exec()
    }

    // ── Blocking status checks ───────────────────────────────────────────────
    if (status === 'cancelled') {
      throw new AppError(
        403,
        'Your subscription has been cancelled. Please contact platform support.'
      )
    }

    if (status === 'expired') {
      throw new AppError(
        403,
        'Your subscription has expired. All access has been suspended. Please renew your subscription to continue.'
      )
    }

    if (status !== 'active' && status !== 'grace') {
      // Covers 'none', 'payment_pending', 'upcoming', etc.
      throw new AppError(403, 'Your subscription is not active. Please contact platform support.')
    }

    // ── Grace period – allow access but attach warning ──────────────────────
    if (status === 'grace') {
      const daysLeft = gracePeriodEndDate
        ? Math.max(0, Math.ceil((new Date(gracePeriodEndDate) - now) / (1000 * 60 * 60 * 24)))
        : 0

      req.subscriptionWarning = {
        code: 'GRACE_PERIOD',
        message: `Your subscription has expired. You have ${daysLeft} day(s) remaining in your grace period. Please renew to avoid interruption.`,
        daysLeft,
        graceEndsAt: gracePeriodEndDate,
      }
    }

    // ── Active – attach expiry warning if near end ──────────────────────────
    if (status === 'active' && endDate) {
      const daysLeft = Math.max(0, Math.ceil((new Date(endDate) - now) / (1000 * 60 * 60 * 24)))

      if (daysLeft <= 7) {
        req.subscriptionWarning = {
          code: 'EXPIRING_SOON',
          message: `Your subscription expires in ${daysLeft} day(s). Please renew soon.`,
          daysLeft,
          expiresAt: endDate,
        }
      }
    }

    next()
  } catch (err) {
    next(err)
  }
}

module.exports = subscriptionGuard
