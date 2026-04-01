const User = require('../../../modules/user/user.model')
const roleModel = require('../../../modules/user/role.model')
const bcrypt = require('bcrypt')
const { generateAccessToken, generateRefreshToken } = require('../../../utils/generate.token')

const seedSuperAdmin = async () => {
  try {
    let admin = await User.findOne({
      email: process.env.SUPERADMIN_SEED_EMAIL,
    })

    // CREATE IF NOT EXISTS
    if (!admin) {
      if (!process.env.SUPERADMIN_SEED_EMAIL || !process.env.SUPERADMIN_SEED_PASSWORD) {
        console.warn('⚠️ SUPERADMIN ENV missing')
        return
      }

      // const hashedPassword = await bcrypt.hash(process.env.SUPERADMIN_SEED_PASSWORD, 12)
const role =  await roleModel.create({
        // school_id: null,
   
        name: 'SUPER_ADMIN',
      })
      admin = await User.create({
        name: 'Super Admin',
        email: process.env.SUPERADMIN_SEED_EMAIL,
        phone: process.env.SUPERADMIN_SEED_PHONE,
        password: process.env.SUPERADMIN_SEED_PASSWORD,
        school_id: null,
        roleId : role._id,
      })

     

      console.log('🌱 SuperAdmin created')
    }

    // 🔐 GENERATE TOKENS
    const accessToken = generateAccessToken({
      userId: admin._id,
      role: 'SUPER_ADMIN',
    })

    const refreshToken = generateRefreshToken({
      userId: admin._id,
    })

    // ❗ IMPORTANT FIX: SAVE BOTH TOKENS
    await User.findByIdAndUpdate(
      admin._id,
      {
        accessToken: accessToken,
        refreshToken: refreshToken,
      },
      { new: true }
    )

    // console.log('🔐 Access Token:', accessToken)
    // console.log('🔄 Refresh Token stored in DB')
  } catch (err) {
    console.error('❌ SuperAdmin seed failed:', err.message)
  }
}

module.exports = seedSuperAdmin
