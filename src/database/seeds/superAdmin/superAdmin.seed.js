const SuperAdminModel = require('../../../modules/user/user.model');
const roleModel = require('../../../modules/user/role.model');
const bcrypt = require("bcrypt");

const seedSuperAdmin = async () => {
  try {
    const exists = await SuperAdminModel.findOne();

    if (exists) {
      console.log("⚠️ SuperAdmin already exists");
      return;
    }

    if (!process.env.SUPERADMIN_SEED_EMAIL || !process.env.SUPERADMIN_SEED_PASSWORD) {
      console.warn("⚠️ SUPERADMIN ENV missing");
      return;
    }

    //  HASH PASSWORD
    const hashedPassword = await bcrypt.hash(
      process.env.SUPERADMIN_SEED_PASSWORD,
      12
    );

    //  CREATE SUPER ADMIN
    const admin = await SuperAdminModel.create({
      name: "Super Admin",
      email: process.env.SUPERADMIN_SEED_EMAIL,
      password: hashedPassword,
      school_id: null
    });

    //  CREATE ROLE FOR SUPER ADMIN
    await roleModel.create({
      school_id: null,
      role_id: admin._id,
      name: "SUPER_ADMIN"
    });

    console.log("🌱 SuperAdmin + Role seeded successfully");

  } catch (err) {
    console.error("SuperAdmin seed failed:", err.message);
  }
};

module.exports = seedSuperAdmin;