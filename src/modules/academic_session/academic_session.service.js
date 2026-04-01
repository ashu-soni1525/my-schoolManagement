const AcademicSession = require('./academic_session.model.js')
const { AppError } = require('../../utils/AppError.js')

const getAcademicSession = (startDate, endDate) => {
  const startYear = new Date(startDate).getFullYear()

  const endYear = new Date(endDate).getFullYear()

  return `${startYear}-${endYear}`
}

const allowedStatus = ['active', 'completed', 'inactive', 'upcoming']

function validateStatus(status) {
  if (!allowedStatus.includes(status)) {
    throw new AppError(422, 'Invalid session status')
  }
}

function validateAcademicSessionFormat(session) {
  if (!/^\d{4}-\d{4}$/.test(session)) throw new AppError(422, 'Invalid session format')
  return null
}

function validateSessionDates(startDate, endDate, academicSession) {
  const start = new Date(startDate)
  const end = new Date(endDate)
  const [startYear, endYear] = academicSession.split('-').map(Number)

  if (start >= end) throw new AppError(422, 'Start date must be before end date')
  if (start.getFullYear() !== startYear || end.getFullYear() !== endYear) {
    throw new AppError(422, 'Session years do not match dates')
  }

  const diffInYears = (end - start) / (1000 * 60 * 60 * 24 * 365.25)
  if (diffInYears >= 2) throw new AppError(422, 'Session cannot exceed two years')

  return null
}

async function ensureSessionUnique(academicSession, schoolId) {
  const exists = await AcademicSession.findOne({ academicSession, schoolId })
  if (exists) throw new AppError(422, 'Session already exists')
  return null
}

async function ensureNoActiveSessionExists(schoolId) {
  const active = await AcademicSession.findOne({ status: 'active', schoolId })
  if (active) throw new AppError(422, 'An active session already exists')
  return null
}

function validateSessionDatesOnly(start, end) {
  if (start >= end) throw new AppError(422, 'Start date must be before end date')
  return null
}

function validateSessionDuration(start, end) {
  const diffInYears = (end - start) / (1000 * 60 * 60 * 24 * 365.25)
  if (diffInYears >= 2) throw new AppError(422, 'Session cannot exceed two years')
  return null
}

module.exports = {
  createSession: async (startDate, endDate, status, adminId, schoolId) => {
    validateStatus(status)

    const academicSession = getAcademicSession(startDate, endDate)

    validateAcademicSessionFormat(academicSession)

    validateSessionDates(startDate, endDate, academicSession)

    await ensureSessionUnique(academicSession, schoolId)

    if (status === 'active') await ensureNoActiveSessionExists(schoolId)

    const session = await AcademicSession.create({
      schoolId,
      academicSession,
      startDate,
      endDate,
      status,
      isCurrent: status === 'active',
      createdBy: adminId,
    })

    return session
  },
  getAllSessions: async (schoolId) => {
    const sessions = await AcademicSession.find({ schoolId: schoolId }).sort({ createdAt: -1 })

    if (!sessions || sessions.length === 0) {
      throw new AppError(422, 'No academic sessions found')
    }

    return sessions
  },
  getSessionById: async (id) => {
    const session = await AcademicSession.findById(id)
    console.log(session)

    if (!session) {
      throw new AppError(422, 'No academic sessions found')
    }

    return session
  },

  updateSession: async (id, data) => {
    const session = await AcademicSession.findById(id)

    if (!session) throw new AppError(404, 'No academic sessions found')

    const start = data.startDate ? new Date(data.startDate) : new Date(session.startDate)
    const end = data.endDate ? new Date(data.endDate) : new Date(session.endDate)

    // validateSessionDates(start, end, session.academicSession)
    validateSessionDuration(start, end)

    if (data.status) validateStatus(data.status)

    if (data.status === 'active') await ensureNoActiveSessionExists(session.schoolId)
    session.status = data.status ?? session.status
    session.isCurrent = data.status === 'active' ? true : session.isCurrent

    if (data.academicSession) session.academicSession = data.academicSession
    if (data.startDate) session.startDate = start
    if (data.endDate) session.endDate = end

    await session.save()

    // await schoolSettingModel.findOneAndUpdate(
    //   { academicSessionId: session._id },
    //   { $set: { status: session.status } }
    // )

    return session
  },
}
