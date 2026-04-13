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
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      required: true,
    },
    classTeacherId: {
      // single class teacher (ref to User)
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    // teachers: [
    //   // all teachers assigned to this section (optional)
    //   {
    //     type: mongoose.Schema.Types.ObjectId,
    //     ref: 'User',
    //   },
    // ],
    studentCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true, versionKey: false }
)

sectionSchema.index({ classId: 1 })
sectionSchema.index({ name: 1 })

module.exports = mongoose.model('Section', sectionSchema)
