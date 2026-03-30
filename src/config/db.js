// const { DATABASE_URL } = require('./env');

// async function connect() {
//   // placeholder - connect to DB
//   // e.g., use mongoose or any DB client
//   // console.log(`Connect to DB at ${DATABASE_URL}`);
// }

// module.exports = { connect };


const mongoose = require('mongoose')

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI)
console.log("MONGO_URI:", process.env.MONGO_URI);
    console.log('✅ MongoDB connected successfully')
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message)
    process.exit(1)
  }
}
// central-db/   
module.exports = connectDB
