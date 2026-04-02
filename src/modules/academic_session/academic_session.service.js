const AcademicSession = require('./academic_session.model.js')
const { AppError } = require('../../utils/AppError.js')

function getAcademicSession(startDate, endDate) {
  const startYear = new Date(startDate).getFullYear()
  const endYear = new Date(endDate).getFullYear()
  return `${startYear}-${endYear}`
}

function validateAcademicSessionFormat(session) {
  if (!/^\d{4}-\d{4}$/.test(session)) {
    throw new AppError(422, 'Invalid session format. Use YYYY-YYYY')
  }
}

function validateSessionDates(startDate, endDate, academicSession) {
  const start = new Date(startDate)
  const end = new Date(endDate)
  const [startYear, endYear] = academicSession.split('-').map(Number)

  if (start >= end) {
    throw new AppError(422, 'Start date must be before end date')
  }
  if (start.getFullYear() !== startYear || end.getFullYear() !== endYear) {
    throw new AppError(422, 'Session years do not match the provided dates')
  }

  const diffInYears = (end - start) / (1000 * 60 * 60 * 24 * 365.25)
  if (diffInYears >= 2) {
    throw new AppError(422, 'Session cannot exceed two years')
  }
}

async function ensureSessionUnique(academicSession, schoolId) {
  const exists = await AcademicSession.findOne({ academicSession, schoolId })
  if (exists) {
    throw new AppError(422, 'Session already exists for this school')
  }
}

async function determineSessionStatus(schoolId) {
  const activeSession = await AcademicSession.findOne({ status: 'active', schoolId })
  if (!activeSession) {
    return 'active'
  }

  const upcomingSession = await AcademicSession.findOne({ status: 'upcoming', schoolId })
  if (!upcomingSession) {
    return 'upcoming'
  }

  throw new AppError(
    422,
    'Cannot create a new session because there is already an active session and an upcoming session. Please complete one of them first.'
  )
}

async function ensureNoOtherActiveSession(schoolId, excludeSessionId) {
  const active = await AcademicSession.findOne({
    _id: { $ne: excludeSessionId },
    status: 'active',
    schoolId,
  })
  if (active) {
    throw new AppError(
      422,
      'Another active session already exists. Only one active session is allowed.'
    )
  }
}

async function ensureNoOtherUpcomingSession(schoolId, excludeSessionId) {
  const upcoming = await AcademicSession.findOne({
    _id: { $ne: excludeSessionId },
    status: 'upcoming',
    schoolId,
  })
  if (upcoming) {
    throw new AppError(
      422,
      'Another upcoming session already exists. Only one upcoming session is allowed.'
    )
  }
}

async function ensureNonCompletedLimitOnUpdate(schoolId, excludeSessionId, newStatus) {
  const nonCompletedCount = await AcademicSession.countDocuments({
    schoolId,
    _id: { $ne: excludeSessionId },
    status: { $in: ['active', 'upcoming'] },
  })

  if (['active', 'upcoming'].includes(newStatus) && nonCompletedCount >= 2) {
    throw new AppError(
      422,
      'Cannot have more than two non‑completed sessions (one active, one upcoming). Please complete an existing session first.'
    )
  }
}

function validateStatusForUpdate(status) {
  const allowed = ['active', 'upcoming', 'completed']
  if (!allowed.includes(status)) {
    throw new AppError(422, 'Invalid status. Allowed: active, upcoming, completed')
  }
}

module.exports = {
  createSession: async (startDate, endDate, adminId, schoolId) => {
    const academicSession = getAcademicSession(startDate, endDate)

    validateAcademicSessionFormat(academicSession)

    validateSessionDates(startDate, endDate, academicSession)
    await ensureSessionUnique(academicSession, schoolId)

    const statuses = await determineSessionStatus(schoolId)

    const session = await AcademicSession.create({
      schoolId,
      academicSession,
      startDate,
      endDate,
      status: statuses,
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
    if (!session) throw new AppError(404, 'Academic session not found')

    const schoolId = session.schoolId

    let finalStart = data.startDate ? new Date(data.startDate) : session.startDate
    let finalEnd = data.endDate ? new Date(data.endDate) : session.endDate
    let finalAcademicSession = data.academicSession || session.academicSession

    const datesChanged = data.startDate || data.endDate
    const academicSessionChanged =
      data.academicSession && data.academicSession !== session.academicSession

    if (datesChanged) {
      finalAcademicSession = getAcademicSession(finalStart, finalEnd)
      validateAcademicSessionFormat(finalAcademicSession)
      validateSessionDates(finalStart, finalEnd, finalAcademicSession)
      const exists = await AcademicSession.findOne({
        _id: { $ne: id },
        academicSession: finalAcademicSession,
        schoolId,
      })
      if (exists) throw new AppError(422, 'Session already exists for this school')
    } else if (academicSessionChanged) {
      validateAcademicSessionFormat(data.academicSession)
      const [startYear, endYear] = data.academicSession.split('-').map(Number)
      if (finalStart.getFullYear() !== startYear || finalEnd.getFullYear() !== endYear) {
        throw new AppError(422, 'Academic session years do not match the session dates')
      }
      const exists = await AcademicSession.findOne({
        _id: { $ne: id },
        academicSession: data.academicSession,
        schoolId,
      })
      if (exists) throw new AppError(422, 'Session already exists for this school')
    }

    if (!datesChanged && academicSessionChanged) {
      const diffInYears = (finalEnd - finalStart) / (1000 * 60 * 60 * 24 * 365.25)
      if (diffInYears >= 2) throw new AppError(422, 'Session cannot exceed two years')
    }

    // 5. Status update validations
    let newStatus = session.status
    if (data.status) {
      validateStatusForUpdate(data.status)
      newStatus = data.status

      if (newStatus === 'active') {
        await ensureNoOtherActiveSession(schoolId, id)
      } else if (newStatus === 'upcoming') {
        await ensureNoOtherUpcomingSession(schoolId, id)
      }
    }

    await ensureNonCompletedLimitOnUpdate(schoolId, id, newStatus)

    if (data.academicSession) session.academicSession = finalAcademicSession
    if (data.startDate) session.startDate = finalStart
    if (data.endDate) session.endDate = finalEnd
    if (data.status) session.status = newStatus

    await session.save()
    return session
  },

  // Functions called by the cron
  syncAcademicSessions: async () => {
    const now = new Date()
    let updatedCount = 0

    const expiredActiveSessions = await AcademicSession.find({
      status: 'active',
      endDate: { $lt: now },
    })

    for (const session of expiredActiveSessions) {
      const schoolId = session.schoolId

      session.status = 'completed'
      await session.save()
      updatedCount++

      const upcoming = await AcademicSession.findOne({
        schoolId,
        status: 'upcoming',
      })

      if (upcoming) {
        upcoming.status = 'active'
        await upcoming.save()
        updatedCount++
      }
    }

    const orphanedUpcoming = await AcademicSession.find({
      status: 'upcoming',
      startDate: { $lte: now },
    })

    for (const upcoming of orphanedUpcoming) {
      const activeExists = await AcademicSession.findOne({
        schoolId: upcoming.schoolId,
        status: 'active',
      })
      if (!activeExists) {
        upcoming.status = 'active'
        await upcoming.save()
        updatedCount++
      }
    }

    return {
      processed: expiredActiveSessions.length + orphanedUpcoming.length,
      updated: updatedCount,
    }
  },
}
