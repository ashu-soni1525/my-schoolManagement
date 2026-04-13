const crypto = require('crypto')
const SchoolModel = require('../../modules/super-admin/school.model')
const AdminModel = require('../../modules/super-admin/admin.model')
const userModel = require('../user/user.model')
const roleModel = require('../user/role.model')
const adminWelcomeTemplate = require('../../utils/emailTemplates/EmailWelcomeTemplate')
const { sendMail } = require('../../utils/mailer')
const { AppError } = require('../../utils/AppError')
const SubscriptionPlanModel = require('../../modules/subscription/subscriptionplan.model')
const SubscriptionModel = require('../../modules/subscription/subscription.model')

const generateTempPassword = () => {
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase()
  return `Sms@${rand}`
}

const calculateEndDate = (durationDays, fromDate = new Date()) => {
  const days = Number(durationDays)

  if (!Number.isFinite(days)) return null

  const endDate = new Date(fromDate)
  endDate.setDate(endDate.getDate() + days)

  return endDate
}

const calculateGraceEndDate = (endDate, gracePeriodDays = 7) => {
  if (!endDate) return null

  const graceEndDate = new Date(endDate)
  graceEndDate.setDate(graceEndDate.getDate() + gracePeriodDays)

  return graceEndDate
}

const schoolService = {
  registerSchool: async ({
    name,
    email,
    phone,
    address,
    adminName,
    adminEmail,
    adminPhone,
    superAdminId,
  }) => {
    const adminDuplicateQuery = [{ email: adminEmail }]

    if (adminPhone) {
      adminDuplicateQuery.push({ phone: adminPhone })
    }

    const [existingSchool, existingAdmin, adminRole, freePlan] = await Promise.all([
      SchoolModel.findOne({
        $or: [{ email }, { phone }],
      }),
      userModel.findOne({
        $or: adminDuplicateQuery,
      }),
      roleModel.findOne({
        name: 'ADMIN',
      }),
      SubscriptionPlanModel.findOne({
        name: /^free$/i,
        status: 'active',
      })
        .sort({ createdAt: -1 })
        .lean(),
    ])

    // Check duplicate school
    if (existingSchool) {
      const err = new Error('SCHOOL_ALREADY_EXISTS')
      err.statusCode = 409
      throw err
    }

    // Check duplicate admin
    if (existingAdmin) {
      const err = new Error('ADMIN_EMAIL_ALREADY_EXISTS')
      err.statusCode = 409
      throw err
    }

    if (!adminRole) {
      throw new AppError(404, 'ADMIN_ROLE_NOT_FOUND')
    }

    if (!freePlan) {
      throw new AppError(404, 'ACTIVE_FREE_PLAN_NOT_FOUND')
    }

    const tempPassword = generateTempPassword()
    const gracePeriodDays = 7
    let school
    let admin
    let subscription

    try {
      school = await SchoolModel.create({
        name,
        email,
        phone,
        address,
        isActive: true,
        registeredBy: superAdminId,
      })

      if (!school) {
        throw new AppError(500, 'School creation failed')
      }

      admin = await userModel.create({
        school_id: school._id,
        name: adminName,
        email: adminEmail,
        phone: adminPhone || null,
        password: tempPassword,
        roleId: adminRole._id,
        isActive: true,
      })

      const startDate = new Date()
      const endDate = calculateEndDate(freePlan.duration_days, startDate)
      const gracePeriodEndDate = calculateGraceEndDate(endDate, gracePeriodDays)

      subscription = await SubscriptionModel.create({
        schoolId: school._id,
        plan: freePlan._id,
        startDate,
        endDate,
        gracePeriodDays,
        gracePeriodEndDate,
        status: 'active',
        amount: Number(freePlan.price) || 0,
        currency: 'INR',
        paymentMethod: 'free',
        activatedBy: superAdminId,
        notes: 'Auto-assigned free subscription during school registration.',
      })

      school.subscriptionId = subscription._id
      school.subscriptionStatus = subscription.status
      school.subscriptionEndDate = subscription.endDate
      await school.save()
    } catch (error) {
      await Promise.allSettled([
        subscription?._id
          ? SubscriptionModel.findByIdAndDelete(subscription._id)
          : Promise.resolve(),
        admin?._id ? userModel.findByIdAndDelete(admin._id) : Promise.resolve(),
        school?._id ? SchoolModel.findByIdAndDelete(school._id) : Promise.resolve(),
      ])

      throw error
    }

    const html = adminWelcomeTemplate({
      adminName,
      schoolName: school.name,
      email: admin.email,
      password: tempPassword,
    })

    await sendMail({
      to: admin.email,
      subject: 'Your Admin Account Created',
      html,
    })
    return {
      school,
      admin: {
        id: admin._id,
        email: admin.email,
        tempPassword,
      },
      subscription: {
        id: subscription._id,
        planId: freePlan._id,
        planName: freePlan.name,
        status: subscription.status,
        startDate: subscription.startDate,
        endDate: subscription.endDate,
        paymentMethod: subscription.paymentMethod,
        amount: subscription.amount,
      },
    }
  },

  // ─── Get All Schools ─────────────────────────────
  getAllSchools: async ({ page = 1, limit = 20, search = '', isActive }) => {
    const query = {}

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ]
    }

    if (typeof isActive === 'boolean') query.isActive = isActive

    const skip = (page - 1) * limit

    const schools = await SchoolModel.aggregate([
      { $match: query },

      {
        $lookup: {
          from: 'users',
          let: { schoolId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $eq: ['$school_id', '$$schoolId'],
                },
              },
            },
            {
              $lookup: {
                from: 'roles',
                localField: 'roleId',
                foreignField: '_id',
                as: 'role',
              },
            },
            { $unwind: '$role' },
            {
              $match: {
                'role.name': 'ADMIN', // filter admin only
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                email: 1,
                phone: 1,
                status: 1,
              },
            },
          ],
          as: 'admin',
        },
      },

      {
        $unwind: {
          path: '$admin',
          preserveNullAndEmptyArrays: true,
        },
      },

      {
        $project: {
          name: 1,
          email: 1,
          phone: 1,
          address: 1,
          isActive: 1,
          createdAt: 1,
          admin: 1,
        },
      },

      { $sort: { createdAt: -1 } },
      { $skip: skip },
      { $limit: limit },
    ])

    const total = await SchoolModel.countDocuments(query)

    return {
      schools,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    }
  },

  // ─── Get School By ID ─────────────────────────────
  getSchoolById: async (id) => {
    const school = await SchoolModel.findById(id).populate('registeredBy', 'name email')
    if (!school) {
      throw new AppError(404, 'school not found')
    }
    return school
  },

  // ─── Toggle Status ─────────────────────────────
  toggleSchoolStatus: async (id, isActive) => {
    const school = await SchoolModel.findByIdAndUpdate(id, { isActive }, { new: true })
    let status = isActive ? 'active' : 'inactive'

    await userModel.findOneAndUpdate({ school_id: id }, { status }, { new: true })
    if (!school) {
      throw new AppError(404, 'school not found')
    }

    return school
  },

  //////////---------CREATE ROLE BY ADMIN---------//////////
  createRole: async ({ name }) => {
    const existing = await roleModel.findOne({ name })

    if (existing) {
      throw new AppError(409, 'ROLE_ALREADY_EXISTS')
    }

    const role = await roleModel.create({ name })

    return role
  },

  getRoles: async () => {
    const roles = await roleModel.find({}).sort({ createdAt: -1 })
    return roles
  },

  getRoleById: async (id) => {
    const role = await roleModel.findById(id)

    if (!role) {
      throw new AppError(404, 'ROLE_NOT_FOUND')
    }

    return role
  },

  updateRole: async (id, { name }) => {
    const role = await roleModel.findOne({ _id: id })

    if (!role) {
      throw new AppError(404, 'ROLE_NOT_FOUND_OR_UNAUTHORIZED')
    }

    const existing = await roleModel.findOne({
      _id: { $ne: id },
      name,
    })

    if (existing) {
      throw new AppError(409, 'ROLE_ALREADY_EXISTS')
    }

    role.name = name || role.name

    await role.save()

    return role
  },

  deleteRole: async (id) => {
    const role = await roleModel.findOne({ _id: id })

    if (!role) {
      throw new AppError(404, 'ROLE_NOT_FOUND_OR_UNAUTHORIZED')
    }

    await roleModel.findByIdAndDelete(id)

    return true
  },
  getAdmins: async () => {
    const admins = await userModel
      .find({ roleId: await roleModel.findOne({ name: 'ADMIN' }) })
      .populate('school_id', 'name')
      .select('name email phone status createdAt')

    return admins
  },

  getdashboardData: async (year) => {
    try {
      const startDate = new Date(year, 0, 1)
      const endDate = new Date(year, 11, 31, 23, 59, 59, 999)

      const baseFilter = {
        createdAt: { $gte: startDate, $lte: endDate },
      }

      const [schoolCount, activeSchoolCount, subscriptionCount, activeSubscriptionCount] =
        await Promise.all([
          SchoolModel.countDocuments(baseFilter),
          SchoolModel.countDocuments({ ...baseFilter, isActive: true }),
          SubscriptionPlanModel.countDocuments(baseFilter),
          SubscriptionPlanModel.countDocuments({ ...baseFilter, status: 'active' }),
        ])

      return {
        schoolCount,
        activeSchoolCount,
        subscriptionCount,
        activeSubscriptionCount,
      }
    } catch (error) {
      console.error('Dashboard Error:', error)
      throw error
    }
  },
}

module.exports = schoolService
