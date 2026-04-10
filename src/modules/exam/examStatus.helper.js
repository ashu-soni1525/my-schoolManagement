const { AppError } = require('../../utils/AppError')

const EXAM_STATUS = Object.freeze({
  DRAFT: 'draft',
  SCHEDULED: 'scheduled',
  COMPLETED: 'completed',
  RESULT_PUBLISHED: 'result_published',
  LEGACY_PUBLISHED: 'published',
})

const ORDERED_FLOW = [
  EXAM_STATUS.DRAFT,
  EXAM_STATUS.SCHEDULED,
  EXAM_STATUS.COMPLETED,
  EXAM_STATUS.RESULT_PUBLISHED,
]

const PUBLIC_TIMETABLE_STATUSES = [
  EXAM_STATUS.SCHEDULED,
  EXAM_STATUS.COMPLETED,
  EXAM_STATUS.RESULT_PUBLISHED,
]

const RESULT_VISIBLE_STATUSES = [EXAM_STATUS.RESULT_PUBLISHED]

const normalizeExamStatus = (status) => {
  if (!status) return EXAM_STATUS.DRAFT
  if (status === EXAM_STATUS.LEGACY_PUBLISHED) return EXAM_STATUS.RESULT_PUBLISHED
  return status
}

const isValidExamStatus = (status) => ORDERED_FLOW.includes(normalizeExamStatus(status))

const assertValidExamStatus = (status) => {
  if (!isValidExamStatus(status)) {
    throw new AppError(422, 'Invalid exam status')
  }
}

const assertValidExamStatusTransition = ({ fromStatus, toStatus }) => {
  const from = normalizeExamStatus(fromStatus)
  const to = normalizeExamStatus(toStatus)

  assertValidExamStatus(from)
  assertValidExamStatus(to)

  const fromIndex = ORDERED_FLOW.indexOf(from)
  const toIndex = ORDERED_FLOW.indexOf(to)

  if (toIndex < fromIndex) {
    throw new AppError(422, `Invalid status transition from ${from} to ${to}`)
  }

  if (toIndex - fromIndex > 1) {
    throw new AppError(422, `Status must follow lifecycle flow: ${ORDERED_FLOW.join(' -> ')}`)
  }

  return to
}

const canEditMarks = (status) => normalizeExamStatus(status) === EXAM_STATUS.COMPLETED

const isMarksLocked = (status) => normalizeExamStatus(status) === EXAM_STATUS.RESULT_PUBLISHED

module.exports = {
  EXAM_STATUS,
  ORDERED_FLOW,
  PUBLIC_TIMETABLE_STATUSES,
  RESULT_VISIBLE_STATUSES,
  normalizeExamStatus,
  isValidExamStatus,
  assertValidExamStatus,
  assertValidExamStatusTransition,
  canEditMarks,
  isMarksLocked,
}
