const mongoose = require('mongoose')

const classSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
    },
    name: {
      type: String,
      required: true,
      enum: ['Prep', 'PreKG', 'KG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
    },

    streams: {
      type: String,
      enum: ['Commerce', 'Arts', 'Science-Math', 'Science-Biology'],
      required: function () {
        return this.name === '11' || this.name === '12'
      },
    },

    subjects: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Subject',
      },
    ],

    academicSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicSession',
    },

    studentCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true, versionKey: false }
)
classSchema.index({ name: 1 })

module.exports = mongoose.model('Class', classSchema)
