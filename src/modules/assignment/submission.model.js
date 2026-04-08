const mongoose = require('mongoose')

const submissionSchema = new mongoose.Schema(
  {
    assignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assignment',
    },
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Teacher',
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
    files: [
      {
        public_id: String,
        secure_url: String,
      },
    ],

    submittedAt: {
      type: Date,
      default: Date.now,
    },

    status: {
      type: String,
      enum: ['Submitted'],
      default: 'Submitted',
    },

    feedback: {
      type: String,
    },
    reviewedAt: {
      type: Date,
    },

    reviewStatus: {
      type: String,
      enum: ['Pending', 'Checked'],
      default: 'Pending',
    },
  },
  { timestamps: true, versionKey: false }
)

module.exports = mongoose.model('Submission', submissionSchema)
