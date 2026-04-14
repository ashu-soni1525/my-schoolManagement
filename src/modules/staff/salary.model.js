const mongoose = require('mongoose')

const salaryInvoiceSchema = new mongoose.Schema(
  {
    file_url: {
      type: String,
      trim: true,
    },
    public_id: {
      type: String,
      trim: true,
    },
    file_name: {
      type: String,
      trim: true,
    },
    uploaded_at: {
      type: Date,
    },
  },
  { _id: false }
)

const salarySchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
      index: true,
    },
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      required: true,
      index: true,
    },
    teacherUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
      min: 2000,
    },
    sundayCount: {
      type: Number,
    },
    paidHolidayCount: {
      type: Number,
    },

    baseSalary: {
      type: Number,
      required: true,
      min: 0,
    },
    perDaySalary: {
      type: Number,
      required: true,
      min: 0,
    },

    workingDays: {
      type: Number,
      required: true,
      min: 0,
    },
    presentDays: {
      type: Number,
      required: true,
      min: 0,
    },
    absentDays: {
      type: Number,
      required: true,
      min: 0,
    },

    generatedSalary: {
      type: Number,
      required: true,
      min: 0,
    },

    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    generatedAt: {
      type: Date,
      default: Date.now,
    },
    invoice: {
      type: salaryInvoiceSchema,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
)

salarySchema.index({ schoolId: 1, staffId: 1, month: 1, year: 1 }, { unique: true })
salarySchema.index({ schoolId: 1, year: 1, month: 1 })

module.exports = mongoose.model('Salary', salarySchema)
