const mongoose = require('mongoose')

const holidaySchema = new mongoose.Schema(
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
      index: true,
    },
    date: {
      type: Date,
      required: true,
    },
    day: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
  },
  { timestamps: true }
)

holidaySchema.index({ schoolId: 1, academicSessionId: 1, date: 1 }, { unique: true })
holidaySchema.index({ schoolId: 1, date: 1 })
holidaySchema.index({ schoolId: 1, academicSessionId: 1, date: 1 })

module.exports = mongoose.model('Holiday', holidaySchema)
