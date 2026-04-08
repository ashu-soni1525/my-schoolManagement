const mongoose = require('mongoose')

const studentPaymentSchema = new mongoose.Schema(
  {
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StudentDetails',
      required: true,
    },

    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      required: true,
    },

    academicSession: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      trim: true,
      ref: 'AcademicSession',
    },

    amount: {
      type: Number,
      required: true,
    },

    paymentMode: {
      type: String,
      enum: ['CASH', 'ONLINE', 'UPI'],
      default: 'CASH',
    },

    paymentDate: {
      type: Date,
      default: Date.now,
    },

    status: {
      type: String,
      enum: ['SUCCESS', 'PENDING', 'FAILED'],
      default: 'SUCCESS',
    },

    remark: {
      type: String,
    },
  },
  { timestamps: true, versionKey: false }
)

module.exports = mongoose.model('StudentPayment', studentPaymentSchema)
