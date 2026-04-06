const mongoose = require('mongoose')

const marksSchema = new mongoose.Schema(
  {
    examId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exam',
      required: true,
      index: true,
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StudentDetails',
      required: true,
      index: true,
    },
    marksObtained: {
      type: Number,
      required: true,
      min: 0,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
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

marksSchema.index({ examId: 1, subjectId: 1, studentId: 1 }, { unique: true })
marksSchema.index({ schoolId: 1, examId: 1, studentId: 1 })
marksSchema.index({ schoolId: 1, studentId: 1 })

module.exports = mongoose.model('ExamMarks', marksSchema)
