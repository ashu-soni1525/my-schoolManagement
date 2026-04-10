const mongoose = require('mongoose')
const { EXAM_STATUS } = require('./examStatus.helper')

const examSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
      index: true,
    },
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      required: true,
      index: true,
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
      // `published` is kept temporarily for backward compatibility with legacy records.
      enum: [
        EXAM_STATUS.DRAFT,
        EXAM_STATUS.SCHEDULED,
        EXAM_STATUS.COMPLETED,
        EXAM_STATUS.RESULT_PUBLISHED,
        EXAM_STATUS.LEGACY_PUBLISHED,
      ],
      default: EXAM_STATUS.DRAFT,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, versionKey: false }
)

examSchema.index({ schoolId: 1, classId: 1, startDate: 1 })
examSchema.index({ schoolId: 1, status: 1, createdAt: -1 })

const examSubjectSchema = new mongoose.Schema(
  {
    examId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exam',
      required: true,
      index: true,
    },
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
      index: true,
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
      index: true,
    },
    maxMarks: {
      type: Number,
      required: true,
      min: 0,
    },
    passMarks: {
      type: Number,
      required: true,
      min: 0,
    },
    examDate: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true, versionKey: false }
)

examSubjectSchema.index({ examId: 1, subjectId: 1 }, { unique: true })
examSubjectSchema.index({ schoolId: 1, examId: 1 })

const Exam = mongoose.model('Exam', examSchema)
const ExamSubject = mongoose.model('ExamSubject', examSubjectSchema)

module.exports = {
  Exam,
  ExamSubject,
}
