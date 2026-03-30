// const http = require('http');
// const app = require('./app');
// require("dotenv").config();
// const { PORT } = require('./config/env');
// const SuperAdminModel = require('./modules/user/user.model');
// const connectDB = require('./config/db');

// const server = http.createServer(app);


// const seedSuperAdmin = async () => {
//   try {
//     const exists = await SuperAdminModel.findOne()
//     if (exists) return  

//     if (!process.env.SUPERADMIN_SEED_EMAIL || !process.env.SUPERADMIN_SEED_PASSWORD) {
//       console.warn('⚠️  SUPERADMIN_SEED_EMAIL or SUPERADMIN_SEED_PASSWORD not set. Skipping seed.')
//       return
//     }
    
//     await SuperAdminModel.create({
//       name:         'Super Admin',
//       email:        process.env.SUPERADMIN_SEED_EMAIL,
//       password: process.env.SUPERADMIN_SEED_PASSWORD,
//     })

//     console.log(`🌱 SuperAdmin seeded: ${process.env.SUPERADMIN_SEED_EMAIL}`)
//   } catch (err) {
//     console.error('SuperAdmin seed failed:', err.message)
//   }
// }

// const startServer = async () => {
//   // 1. Connect to central DB
//   await connectDB()

//   // 2. Seed first SuperAdmin if none exists
//   await seedSuperAdmin()

//   // 3. Start Express
//   app.listen(PORT, () => {
//     console.log(`🚀 SMS Server running on port ${PORT}`)
//     console.log(`📡 Central DB: Connected`)
 
//   })
// }

// startServer()

require('dotenv').config()
const app = require('./app')
const SuperAdminModel = require('./modules/user/user.model');
const connectDB = require('./config/db')
const bcrypt = require("bcrypt");
const roleModel = require('./modules/user/role.model');


const PORT = process.env.PORT || 4000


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

    // ✅ HASH PASSWORD
    const hashedPassword = await bcrypt.hash(
      process.env.SUPERADMIN_SEED_PASSWORD,
      12
    );

    // ✅ CREATE SUPER ADMIN
    const admin = await SuperAdminModel.create({
      name: "Super Admin",
      email: process.env.SUPERADMIN_SEED_EMAIL,
      password: hashedPassword,
      school_id: null
    });

    // ✅ CREATE ROLE FOR SUPER ADMIN
    await roleModel.create({
      school_id: null,
      role_id: admin._id, // link with user
      name: "SUPER_ADMIN"
    });

    console.log("🌱 SuperAdmin + Role seeded successfully");

  } catch (err) {
    console.error("SuperAdmin seed failed:", err.message);
  }
};
const startServer = async () => {
  // 1. Connect to central DB
  await connectDB()

  // 2. Seed first SuperAdmin if none exists
  await seedSuperAdmin()

  // 3. Start Express
  app.listen(PORT, () => {
    console.log(`🚀 SMS Server running on port ${PORT}`)
    console.log(`📡 Central DB: Connected`)
 
  })
}

startServer()
