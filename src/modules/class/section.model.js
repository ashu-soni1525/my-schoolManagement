const mongoose = require('mongoose')

const sectionSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      enum: ['A', 'B', 'C', 'D'],
    },
    classTeacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher',
    },
    teachers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Teacher',
      },
    ],
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
    },
    studentCount: {
      type: Number,
      default: 0,
    },
    classTeacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    versionKey: false,
  }
)

// Index for faster queries
sectionSchema.index({ classId: 1 })
sectionSchema.index({ name: 1 })

module.exports = mongoose.model('Section', sectionSchema)
