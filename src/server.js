require("dotenv").config();
const app = require("./app");
const connectDB = require("./database/connection");
const seedSuperAdmin = require("./database/seeds/superAdmin/superAdmin.seed");

const PORT = process.env.PORT || 4000;

const startServer = async () => {
  try {
    // 1. Connect DB
    await connectDB();

    // 2. Run seed
    await seedSuperAdmin();

    // 3. Start server
    app.listen(PORT, () => {
      console.log(`🚀 SMS Server running on port ${PORT}`);
      console.log(`📡 Central DB: Connected`);
    });
  } catch (error) {
    console.error("❌ Server start failed:", error.message);
    process.exit(1);
  }
};

startServer();
