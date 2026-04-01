const mongoose = require('mongoose')

const roleSchema = new mongoose.Schema(
  {
    // school_id: {
    //   type: mongoose.Schema.Types.ObjectId,
    //   ref: 'School',
    //   default: null, // NULL = super_admin
    // },

    // userId: {
    //   type: mongoose.Schema.Types.ObjectId,
    //   ref: 'User',
    //   default: null, // NULL = super_admin
    // },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    // created_at: {
    //   type: Date,
    //   default: Date.now,
    // },
  },
  {
    timestamps: true,
    versionKey: false,
  }
)

// ✅ Unique email index
module.exports = mongoose.model('Role', roleSchema)
