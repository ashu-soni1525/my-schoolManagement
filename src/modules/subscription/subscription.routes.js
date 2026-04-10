// const { protectSuperAdmin } = require('../../../middleware/auth.middleware')

const router = require('express').Router()
const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware')
const ctrl = require('./subscription.controller')

// All subscription management routes are SuperAdmin only
// router.use(protectSuperAdmin)

// ── Create subscription for a school ─────────────────────────────────────────
// POST /api/v1/superadmin/subscriptions
// Body: { schoolId, plan, amount?, paymentMethod?, transactionId?, gracePeriodDays?, notes? }
router.post('/', authenticate, authorizeRoles('ADMIN'), ctrl.create)

// ── Get all subscriptions (with filters + summary) ────────────────────────────
// GET /api/v1/superadmin/subscriptions
// ?status=active|grace|expired|cancelled
// &plan=yearly|three_year|lifetime
// &search=springdale
// &page=1&limit=20
router.get('/', authenticate, authorizeRoles('SUPER_ADMIN'), ctrl.getAll)

// // ── Renew or upgrade subscription ─────────────────────────────────────────────
// // PUT /api/v1/superadmin/subscriptions/:schoolId/renew
// // Body: { plan, amount?, paymentMethod?, transactionId?, notes? }
router.put('/renew', authenticate, authorizeRoles('ADMIN'), ctrl.renew)

// // ── Get subscriptions expiring soon ───────────────────────────────────────────
// // GET /api/v1/superadmin/subscriptions/expiring-soon?days=30
// // Must be defined BEFORE /:schoolId to avoid route conflict
router.get('/expiring-soon', authenticate, authorizeRoles('SUPER_ADMIN'), ctrl.expiringSoon)

router.post('/verify-payment', ctrl.verify)

// // ── Manually sync expired subscriptions ──────────────────────────────────────
// // POST /api/v1/superadmin/subscriptions/sync-expired
// // Normally called by cron — useful for manual trigger / testing
router.post('/sync-expired', ctrl.syncExpired)

// // ── Cancel subscription ───────────────────────────────────────────────────────
// // PATCH /api/v1/superadmin/subscriptions/:schoolId/cancel
// // Body: { reason? }
router.patch('/cancel/:schoolId', ctrl.cancel)

// // ── Get subscription for a specific school ────────────────────────────────────
// // GET /api/v1/superadmin/subscriptions/:schoolId
router.get('/school/:schoolId?', authenticate, ctrl.getBySchool)

module.exports = router
