const mongoose = require('mongoose')

const staffSchema = new mongoose.Schema(
  {
    school_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
    },
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    employee_id: {
      type: String,
      required: true,
      trim: true,
    },
    designation: {
      type: String,
      required: true,
      trim: true,
      //   enum: [
      //     'Principal',
      //     'Vice Principal',
      //     'Teacher',
      //     'Administrative Staff',
      //     'Support Staff',
      //     'Librarian',
      //     'Lab Technician',
      //     'Counselor',
      //   ],
    },
    date_of_joining: {
      type: Date,
      required: true,
    },
    department: {
      type: String,
      trim: true,
    },
    qualification: {
      type: String,
      trim: true,
    },
    experience: {
      type: Number,
      default: 0,
    },
    // Salary Management
    salary: {
      type: Number,
      required: true,
      min: 0,
    },
    // Role
    roleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role',
      required: true,
    },

    contact: {
      personal_email: String,
      phone: String,

      address: String,
      city: String,
      state: String,

      country: String,
    },
    // Emergency Contact

    // Status
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
    is_deleted: {
      type: Boolean,
      default: false,
    },
    subjects: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Subject',
      },
    ],
  },
  {
    timestamps: true,
    versionKey: false,
  }
)

// Index for efficient queries
staffSchema.index({ user_id: 1 })
staffSchema.index({ school_id: 1, status: 1, roleId: 1 })
staffSchema.index({ roleId: 1, status: 1 })

module.exports = mongoose.model('Staff', staffSchema)
