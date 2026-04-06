const mongoose = require('mongoose')

const dayEnum = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

const timetableEntrySchema = new mongoose.Schema(
  {
    day: { type: String, enum: dayEnum, required: true },
    periodId: { type: mongoose.Schema.Types.ObjectId, ref: 'Period', required: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { _id: false }
)

const timetableSchema = new mongoose.Schema(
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
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      required: true,
    },
    sectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Section',
      required: true,
    },
    entries: [timetableEntrySchema],
  },
  { timestamps: true, versionKey: false }
)

// One timetable per class+section+session
timetableSchema.index(
  { schoolId: 1, academicSessionId: 1, classId: 1, sectionId: 1 },
  { unique: true }
)

module.exports = mongoose.model('Timetable', timetableSchema)
