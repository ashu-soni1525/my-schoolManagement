const mongoose = require('mongoose')

// Parent model — all parent details + login credentials in ONE schema
// Supports multiple children (sibling scenario)
// One parent account can be linked to multiple students in same school

const parentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
      index: true,
    },
    fatherName: { type: String, trim: true },
    motherName: { type: String, trim: true },
    email: { type: String, trim: true },
    phone: { type: String, trim: true },
    guardianName: { type: String, trim: true },
    occupation: { type: String, trim: true },
    address: { type: String, trim: true },
    children: [
      {
        studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        relation: { type: String, enum: ['father', 'mother', 'guardian'], default: 'guardian' },
        isPrimary: { type: Boolean, default: true },
        linkedAt: { type: Date, default: Date.now },
      },
    ],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
)

parentSchema.index({ schoolId: 1, email: 1 }, { unique: true })
parentSchema.index({ schoolId: 1, 'children.studentId': 1 })

parentSchema.methods.toJSON = function () {
  const obj = this.toObject()
  delete obj.passwordHash
  return obj
}

module.exports = mongoose.model('Parent', parentSchema)
