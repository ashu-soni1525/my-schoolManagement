const mongoose = require('mongoose')

const studentDetailsSchema = new mongoose.Schema(
  {
    // 🔗 Link to User (PRIMARY AUTH ENTITY)
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true, // one-to-one relation
    },

    // 🏫 Scope (optional but recommended for multi-tenant)
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
      index: true,
    },

    // 🔗 Optional: link to application
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StudentApplication',
    },

    // 🎓 Admission Info
    admissionNumber: {
      type: String,
      required: true,
    },
    admissionSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicSession',
    },

    // 👤 Personal Info
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    dob: { type: Date, required: true },
    gender: { type: String, enum: ['male', 'female', 'other'] },

    address: { type: String, trim: true },
    previousSchool: { type: String, trim: true },
    avatarUrl: { type: String, default: null },

    // 🚦 Status
    isActive: {
      type: Boolean,
      default: true,
    },

    isPortalAccessible: {
      type: Boolean,
      default: false,
    },

    // 🔮 Future fields (safe to extend)
    // bloodGroup, religion, category, nationality
    // medicalInfo, transportRouteId, hostelId
  },
  {
    timestamps: true,
  }
)

// ✅ Indexes
studentDetailsSchema.index({ schoolId: 1, admissionNumber: 1 }, { unique: true })
studentDetailsSchema.index({ userId: 1 })
studentDetailsSchema.index({ schoolId: 1, isActive: 1 })
studentDetailsSchema.index({ schoolId: 1, admissionSessionId: 1 })

module.exports = mongoose.model('StudentDetails', studentDetailsSchema)
