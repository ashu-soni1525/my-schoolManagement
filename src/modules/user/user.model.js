const mongoose = require('mongoose')
const bcrypt = require('bcrypt')
const userSchema = new mongoose.Schema(
  {
    school_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
    },
    roleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role',
    },
    phone: {
      type: Number,
      required: true,
      unique: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      // required: true,
    },

    status: {
      type: String,
      enum: ['active', 'inactive', 'blocked'],
      default: 'active',
    },

    accessToken: { type: String },
    refreshToken: { type: String },
  },
  {
    timestamps: true,
    versionKey: false,
  }
)
// userSchema.pre('save', async function () {
//   if (!this.isModified('password')) return
//   this.password = await bcrypt.hash(this.password, 12)
// })

userSchema.pre('save', async function () {
  try {
    // Skip if password is not provided
    if (!this.password) {
      return
    }

    // Skip if password not modified
    if (!this.isModified('password')) {
      return
    }

    const saltRounds = 12
    this.password = await bcrypt.hash(this.password, saltRounds)
  } catch (error) {
    console.log(error)
    return
  }
})

// Essential for filtering by school + role
userSchema.index({ school_id: 1, roleId: 1, status: 1 })

userSchema.index({ _id: 1, school_id: 1 })
module.exports = mongoose.model('User', userSchema)
