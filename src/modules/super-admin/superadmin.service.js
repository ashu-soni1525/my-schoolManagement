const crypto = require('crypto')
const SchoolModel = require('../../modules/super-admin/school.model')
const AdminModel = require('../../modules/super-admin/admin.model')
const userModel = require('../user/user.model')
const roleModel = require('../user/role.model')
const adminWelcomeTemplate = require('../../utils/EmailWelcomeTemplate')
const { sendMail } = require('../../utils/mailer')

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
    // console.log(school, 'school')
   const roleId =   await roleModel.findOne({
    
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
  subject: "Your Admin Account Created",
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

    const total = await SchoolModel.countDocuments(query)

    const schools = await SchoolModel.find(query)
      .populate('registeredBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)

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
  createRole: async ({ school_id, name,userId }) => {
    const existing = await roleModel.findOne({
      school_id: school_id || null,
      name,
    })

    if (existing) {
      const err = new Error('ROLE_ALREADY_EXISTS')
      err.statusCode = 409
      throw err
    }

    const role = await roleModel.create({
      school_id: school_id || null,
      userId,
      name,
    })

    return role
  },

  // GET ALL ROLES
getRoles: async (school_id) => {
  let query = {}

  if (school_id) {
    // ✅ Admin → get global + school roles
    query = {
      $or: [
        { school_id: { $eq: null } }, // global roles
        { school_id: school_id },     // school roles
      ],
    }
  } else {
    // ✅ SuperAdmin → only global roles
    query = {
      school_id: { $eq: null },
    }
  }

  const roles = await roleModel
    .find(query)
    .sort({ createdAt: -1 })

  return roles
},
  // GET SINGLE ROLE
getRoleById: async (id, school_id) => {
  const role = await roleModel.findOne({
    _id: id,
    school_id: school_id || null,
  })

  if (!role) {
    const err = new Error('ROLE_NOT_FOUND')
    err.statusCode = 404
    throw err
  }

  return role
},
updateRole: async (id, { name }, school_id) => {
  const role = await roleModel.findOne({
    _id: id,
    school_id: school_id || null,
  })

  if (!role) {
    const err = new Error('ROLE_NOT_FOUND_OR_UNAUTHORIZED')
    err.statusCode = 404
    throw err
  }

  // prevent duplicate name in same scope
  const existing = await roleModel.findOne({
    _id: { $ne: id },
    school_id: school_id || null,
    name,
  })

  if (existing) {
    const err = new Error('ROLE_ALREADY_EXISTS')
    err.statusCode = 409
    throw err
  }

  role.name = name || role.name

  await role.save()

  return role
},
deleteRole: async (id, school_id) => {
  const role = await roleModel.findOne({
    _id: id,
    school_id: school_id || null,
  })

  if (!role) {
    const err = new Error('ROLE_NOT_FOUND_OR_UNAUTHORIZED')
    err.statusCode = 404
    throw err
  }

  await roleModel.findByIdAndDelete(id)

  return true
}
}

module.exports = schoolService
