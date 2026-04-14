const mongoose = require('mongoose')

const academicSessionSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
    },

    academicSession: {
      type: String,
      required: true,

      trim: true,
    },

    startDate: {
      type: Date,
      required: true,
    },

    endDate: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: ['active', 'completed', 'upcoming'],
      default: 'upcoming',
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
  },
  { timestamps: true, versionKey: false }
)
academicSessionSchema.index({ schoolId: 1, status: 1 })
academicSessionSchema.index({ startDate: 1, endDate: 1 })
module.exports = mongoose.model('AcademicSession', academicSessionSchema)
