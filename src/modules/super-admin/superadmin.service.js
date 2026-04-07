const crypto = require('crypto')
const SchoolModel = require('../../modules/super-admin/school.model')
const AdminModel = require('../../modules/super-admin/admin.model')
const userModel = require('../user/user.model')
const roleModel = require('../user/role.model')
const adminWelcomeTemplate = require('../../utils/emailTemplates/EmailWelcomeTemplate')
const { sendMail } = require('../../utils/mailer')
const { AppError } = require('../../utils/AppError')
const SunscriptionPlan = require('../../modules/subscription/subscriptionplan.model')

const generateTempPassword = () => {
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase()
  return `Sms@${rand}`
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
    // Check duplicate school
    const existingSchool = await SchoolModel.findOne({
      $or: [{ email }, { phone }],
    })

    if (existingSchool) {
      const err = new Error('SCHOOL_ALREADY_EXISTS')
      err.statusCode = 409
      throw err
    }

    // Create school
    const school = await SchoolModel.create({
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

    // Check duplicate admin
    const existingAdmin = await userModel.findOne({
      $or: [{ email: adminEmail }, { phone: adminPhone }],
    })

    if (existingAdmin) {
      await SchoolModel.findByIdAndDelete(school._id)

      const err = new Error('ADMIN_EMAIL_ALREADY_EXISTS')
      err.statusCode = 409
      throw err
    }

    const tempPassword = generateTempPassword()
    const roleId = await roleModel.findOne({
      name: 'ADMIN',
    })
    const admin = await userModel.create({
      school_id: school._id,
      name: adminName,
      email: adminEmail,
      phone: adminPhone || null,
      password: tempPassword,
      roleId: roleId._id,
      isActive: true,
    })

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
          SunscriptionPlan.countDocuments(baseFilter),
          SunscriptionPlan.countDocuments({ ...baseFilter, status: 'active' }),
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
