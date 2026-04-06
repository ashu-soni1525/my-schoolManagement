const mongoose = require('mongoose')

const resultSchema = new mongoose.Schema(
  {
    examId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exam',
      required: true,
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StudentDetails',
      required: true,
      index: true,
    },
    totalMarks: {
      type: Number,
      required: true,
      min: 0,
    },
    percentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    grade: {
      type: String,
      required: true,
      trim: true,
    },
    resultStatus: {
      type: String,
      enum: ['pass', 'fail'],
      required: true,
      index: true,
    },
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
      index: true,
    },
  },
  { timestamps: true, versionKey: false }
)

resultSchema.index({ examId: 1, studentId: 1 }, { unique: true })
resultSchema.index({ schoolId: 1, examId: 1 })
resultSchema.index({ schoolId: 1, studentId: 1 })

module.exports = mongoose.model('ExamResult', resultSchema)
