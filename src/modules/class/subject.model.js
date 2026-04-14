const mongoose = require('mongoose')

const subjectSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
    },
    name: { type: String, required: true },
    description: String,

    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
  },
  { timestamps: true, versionKey: false }
)
subjectSchema.index({ name: 1 })
subjectSchema.index({ schoolId: 1, status: 1 })
module.exports = mongoose.model('Subject', subjectSchema)
