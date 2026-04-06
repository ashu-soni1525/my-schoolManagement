const mongoose = require('mongoose')

const assignmentSchema = new mongoose.Schema(
  {
    academicSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicSession',
    },

    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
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

    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
    },

    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher',
      required: true,
    },

    title: {
      type: String,
      required: true,
    },

    description: String,

    dueDate: {
      type: Date,
      required: true,
    },

    fileUrl: {
      public_id: String,
      secure_url: String,
    },

    status: {
      type: String,
      enum: ['In-Progress', 'Expired', 'Overdue', 'Completed'],
      default: 'In-Progress',
    },

    OverDuedays: Number,
  },
  { timestamps: true }
)

module.exports = mongoose.model('Assignment', assignmentSchema)
