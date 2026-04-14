const mongoose = require('mongoose')

// ─── KEY MODEL for session-wise history ──────────────────────────────────────
//
// Every academic year a student gets a NEW enrollment record
// This answers:
//   → Which class was student X in session 2023-2024?
//   → How many students in Class 6-A this session?
//   → Was student promoted, detained, or transferred?
//   → Full academic history from admission to current year
//
// Unique index: one enrollment per student per session per school

const enrollmentSchema = new mongoose.Schema(
  {
    // ── Scope ─────────────────────────────────────────────────────────────────
    schoolId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
      index: true,
    },

    // ── Core References ───────────────────────────────────────────────────────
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
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicSession',
      required: true,
    },
    sectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Section',
      required: true,
    },
    rollNumber: { type: String, trim: true },

    // ── Result at end of session ──────────────────────────────────────────────
    // active      → current session, still enrolled
    // promoted    → moved to next class (new enrollment created for next session)
    // detained    → repeating same class
    // transferred → left school mid-session
    // withdrawn   → officially withdrawn
    result: {
      type: String,
      enum: ['active', 'promoted', 'detained', 'transferred', 'withdrawn'],
      default: 'active',
      index: true,
    },

    enrolledAt: { type: Date, default: Date.now },
    enrolledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },

    // ── Mid-session class change log ──────────────────────────────────────────
    // If student is moved from Class 6-A to 6-B mid-session:
    //   - classId is updated to new class
    //   - old class is pushed to this log
    // Future scope: use this for section-change reports
    classChangeLog: [
      {
        fromClassId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class' },
        toClassId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class' },
        changedAt: { type: Date, default: Date.now },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
        reason: { type: String, trim: true },
      },
    ],
  },
  { timestamps: true }
)

// One enrollment per student per session per school
enrollmentSchema.index({ schoolId: 1, studentId: 1, sessionId: 1, classId: 1 }, { unique: true })
enrollmentSchema.index({ schoolId: 1, classId: 1, sessionId: 1 })
enrollmentSchema.index({ schoolId: 1, enrolledAt: 1 })
enrollmentSchema.index({ schoolId: 1, sessionId: 1 })
enrollmentSchema.index({ schoolId: 1, result: 1 })

module.exports = mongoose.model('Enrollment', enrollmentSchema)
