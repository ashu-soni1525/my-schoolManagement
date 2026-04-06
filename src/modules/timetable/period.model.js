const mongoose = require('mongoose')

const periodSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
      index: true,
    },
    academicSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicSession',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    startTime: {
      type: String,
      required: true,
    },
    endTime: {
      type: String,
      required: true,
    },
    order: {
      type: Number,
      required: true,
    },
    isBreak: {
      type: Boolean,
      default: false,
      required: true,
    },
    // Optional: which days this period applies (default all days)
    // days: [{ type: String, enum: dayEnum }],
  },
  { timestamps: true, versionKey: false }
)

// One school+session can have multiple periods, unique by order
periodSchema.index({ schoolId: 1, academicSessionId: 1, order: 1 }, { unique: true })

module.exports = mongoose.model('Period', periodSchema)
