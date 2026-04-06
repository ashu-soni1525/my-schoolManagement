const mongoose = require('mongoose')

const attendanceSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['student', 'teacher'],
      required: true,
      index: true,
    },
    date: {
      type: Date,
      required: true,
      index: true,
    },
    academicSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicSession',
      required: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    checkInTime: { type: Date },
    checkOutTime: { type: Date },
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
    },
    sectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Section',
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
    },
    periodId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Period',
    },
    studentEntries: [
      {
        studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        status: {
          type: String,
          enum: ['present', 'absent', 'late', 'half-day', 'holiday'],
          default: 'absent',
        },
        remarks: { type: String, trim: true },
        markedAt: { type: Date, default: Date.now },
      },
    ],
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    remarks: { type: String, trim: true },
    isHolidayOverride: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
)

// Indexes
attendanceSchema.index({ schoolId: 1, date: 1, type: 1 })
attendanceSchema.index(
  { schoolId: 1, teacherId: 1, date: 1 },
  { unique: true, partialFilterExpression: { type: 'teacher' } }
)
attendanceSchema.index(
  { schoolId: 1, classId: 1, sectionId: 1, date: 1, periodId: 1 },
  { unique: true, partialFilterExpression: { type: 'student' } }
)
attendanceSchema.index({ 'studentEntries.studentId': 1, date: 1 })

module.exports = mongoose.model('Attendance', attendanceSchema)
