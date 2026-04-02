const mongoose = require('mongoose')

const feeHeadSchema = new mongoose.Schema({
  type: { type: String, required: true },
  amount: { type: Number, required: true },
  isOptional: { type: Boolean, default: false }
})

const feeStructureSchema = new mongoose.Schema(
  {
      schoolId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "School",
        required: true
      },
classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      required: true
    },
    academicSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicSession',
      required: true
    },
    feeHeads: [feeHeadSchema],
    totalAmount: { type: Number, required: true },
  },
  { timestamps: true }
)

module.exports = mongoose.model('FeeStructure', feeStructureSchema)
