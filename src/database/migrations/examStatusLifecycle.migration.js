require('dotenv').config()

const mongoose = require('mongoose')
const connectDB = require('../../database/connection')
const { Exam } = require('../../modules/exam/exam.model')
const { EXAM_STATUS, normalizeExamStatus } = require('../../modules/exam/examStatus.helper')

const runExamStatusLifecycleMigration = async () => {
  await connectDB()

  const now = new Date()

  const publishedResult = await Exam.updateMany(
    { status: EXAM_STATUS.LEGACY_PUBLISHED },
    { $set: { status: EXAM_STATUS.RESULT_PUBLISHED } }
  )

  const knownStatuses = [
    EXAM_STATUS.DRAFT,
    EXAM_STATUS.SCHEDULED,
    EXAM_STATUS.COMPLETED,
    EXAM_STATUS.RESULT_PUBLISHED,
  ]

  const unknownStatusExams = await Exam.find({
    $or: [{ status: { $exists: false } }, { status: { $nin: knownStatuses } }],
  })
    .select('_id status startDate endDate')
    .lean()

  let normalizedUnknownStatuses = 0
  for (const exam of unknownStatusExams) {
    const normalized = normalizeExamStatus(exam.status)
    let nextStatus = knownStatuses.includes(normalized) ? normalized : EXAM_STATUS.DRAFT

    if (!knownStatuses.includes(normalized)) {
      if (exam.endDate && new Date(exam.endDate) < now) {
        nextStatus = EXAM_STATUS.COMPLETED
      } else if (exam.startDate && new Date(exam.startDate) <= now) {
        nextStatus = EXAM_STATUS.SCHEDULED
      }
    }

    await Exam.updateOne({ _id: exam._id }, { $set: { status: nextStatus } })
    normalizedUnknownStatuses += 1
  }

  return {
    publishedToResultPublished: publishedResult.modifiedCount || 0,
    normalizedUnknownStatuses,
  }
}

if (require.main === module) {
  runExamStatusLifecycleMigration()
    .then((result) => {
      console.log('Exam status lifecycle migration completed:', result)
      mongoose.connection.close()
    })
    .catch((error) => {
      console.error('Exam status lifecycle migration failed:', error)
      mongoose.connection.close()
      process.exit(1)
    })
}

module.exports = {
  runExamStatusLifecycleMigration,
}
