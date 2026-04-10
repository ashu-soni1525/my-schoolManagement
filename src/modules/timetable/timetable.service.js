const Period = require('./period.model')
const Timetable = require('./timetable.model')
const Class = require('../class/class.model')
const Subject = require('../class/subject.model')
// const Teacher = require('../teacher/teacher.model')
const { AppError } = require('../../utils/AppError')
const userModel = require('../user/user.model')
const sectionModel = require('../class/section.model')
const { canAccessTimetable } = require('../../acf/timetable')

// -------------------- Period Management --------------------
module.exports.createPeriod = async (data, schoolId) => {
  const { academicSessionId, name, startTime, endTime, order, isBreak } = data
  // Check order uniqueness per school+sessiona
  const existing = await Period.findOne({ schoolId, academicSessionId, order })
  if (existing) throw new AppError(409, `Period with order ${order} already exists`)
  return Period.create({ schoolId, academicSessionId, name, startTime, endTime, order, isBreak })
}

module.exports.getPeriods = async (schoolId) => {
  return Period.find({ schoolId }).sort('order')
}

module.exports.updatePeriod = async (periodId, data, schoolId) => {
  const period = await Period.findOne({ _id: periodId, schoolId })
  const { name, startTime, endTime, order } = data
  if (!period) throw new AppError(404, 'Period not found')
  period.name = name
  period.startTime = startTime
  period.endTime = endTime
  period.order = order
  await period.save()
  return period
}

module.exports.deletePeriod = async (periodId, schoolId) => {
  const result = await Period.deleteOne({ _id: periodId, schoolId })
  if (result.deletedCount === 0) throw new AppError(404, 'Period not found')
  return { deleted: true }
}

// -------------------- Timetable Assignment --------------------
async function checkTeacherClash(schoolId, academicSessionId, entries, excludeTimetableId = null) {
  for (const entry of entries) {
    const { day, periodId, teacherId } = entry
    const query = {
      schoolId,
      academicSessionId,
      entries: { $elemMatch: { day, periodId, teacherId } },
    }
    if (excludeTimetableId) query._id = { $ne: excludeTimetableId }
    const conflicting = await Timetable.findOne(query)
    if (conflicting) {
      throw new AppError(
        409,
        `Teacher is already assigned on ${day} for period ${periodId} in another class/section`
      )
    }
  }
}

module.exports.assignTimetable = async (data, schoolId) => {
  const { academicSessionId, classId, sectionId, entries } = data

  const classDoc = await Class.findOne({ _id: classId, schoolId })
  if (!classDoc) throw new AppError(404, 'Class not found')
  const sectionDoc = await sectionModel.findOne({ _id: sectionId, schoolId, classId })
  if (!sectionDoc) throw new AppError(404, 'Section not found or not linked to class')

  for (const entry of entries) {
    const period = await Period.findOne({ _id: entry.periodId, schoolId, academicSessionId })
    if (!period)
      throw new AppError(404, `Period ${entry.periodId} not found for this school/session`)
    const subject = await Subject.findOne({ _id: entry.subjectId, schoolId })
    if (!subject) throw new AppError(404, `Subject ${entry.subjectId} not found`)
    const teacher = await userModel.findOne({ _id: entry.teacherId, school_id: schoolId })
    if (!teacher) throw new AppError(404, `Teacher ${entry.teacherId} not found`)
  }

  const keySet = new Set()
  for (const entry of entries) {
    const key = `${entry.day}|${entry.periodId}`
    if (keySet.has(key))
      throw new AppError(422, `Duplicate entry for ${entry.day} period ${entry.periodId}`)
    keySet.add(key)
  }

  const existing = await Timetable.findOne({ schoolId, academicSessionId, classId, sectionId })
  await checkTeacherClash(schoolId, academicSessionId, entries, existing?._id)

  if (entries && entries.length > 0) {
    const firstTeacherId = entries[0].teacherId
    await sectionModel.findByIdAndUpdate(sectionId, { classTeacherId: firstTeacherId })
  }

  const timetable = await Timetable.findOneAndUpdate(
    { schoolId, academicSessionId, classId, sectionId },
    { $set: { entries } },
    { upsert: true, new: true }
  )
  return timetable
}

module.exports.getStudentTimetable = async (user, schoolId, classId, sectionId) => {
  const hasAccess = await canAccessTimetable(user, schoolId, classId, sectionId)
  if (!hasAccess) {
    throw new AppError(403, 'You do not have permission to view this timetable')
  }

  const timetable = await Timetable.findOne({ schoolId, classId, sectionId })
    .populate('entries.periodId', 'name startTime endTime order')
    .populate('entries.subjectId', 'name')
    .populate('entries.teacherId', 'name')
  if (!timetable) throw new AppError(404, 'Timetable not found')
  return timetable
}

exports.getTeacherTimetableService = async (teacherId, schoolId, academicSessionId = null) => {
  if (!academicSessionId) {
    const latestSession = await AcademicSession.findOne({ schoolId, isActive: true })
    if (!latestSession) {
      throw new AppError(400, 'No active academic session found. Please provide academicSessionId.')
    }
    academicSessionId = latestSession._id
  }

  const allPeriods = await Period.find({ schoolId, academicSessionId })
    .select('name startTime endTime order')
    .sort({ order: 1 })
    .lean()

  if (!allPeriods.length) {
    throw new AppError(404, 'No periods defined for this academic session')
  }

  const timetables = await Timetable.find({
    schoolId,
    academicSessionId,
    'entries.teacherId': teacherId,
  })
    .populate('classId', 'name')
    .populate('sectionId', 'name')
    .populate('entries.subjectId', 'name')
    .populate('entries.periodId', '_id') // we only need period _id for matching
    .lean()

  // Build a map: key = `${day}_${periodId}` -> schedule info
  const scheduleMap = new Map()

  timetables.forEach((timetable) => {
    const className = timetable.classId?.name || 'N/A'
    const sectionName = timetable.sectionId?.name || 'N/A'
    const classLabel = `${className} - ${sectionName}`

    timetable.entries.forEach((entry) => {
      if (entry.teacherId?.toString() !== teacherId.toString()) return

      const key = `${entry.day}_${entry.periodId?._id.toString()}`
      scheduleMap.set(key, {
        class: classLabel,
        classId: timetable.classId?._id,
        sectionId: timetable.sectionId?._id,
        subject: {
          id: entry.subjectId?._id,
          name: entry.subjectId?.name,
        },
      })
    })
  })

  // 3. Build complete schedule array: one entry per (period, day)
  const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const schedule = []

  allPeriods.forEach((period) => {
    daysOfWeek.forEach((day) => {
      const key = `${day}_${period._id.toString()}`
      const scheduleData = scheduleMap.get(key) || null

      schedule.push({
        day,
        period: {
          _id: period._id,
          name: period.name,
          startTime: period.startTime,
          endTime: period.endTime,
          order: period.order,
          isBreak: period.isBreak,
        },
        class: scheduleData?.class || null,
        classId: scheduleData?.classId || null,
        sectionId: scheduleData?.sectionId || null,
        subject: scheduleData?.subject || null,
      })
    })
  })

  // 4. Group by day for frontend convenience
  const groupedByDay = {}
  schedule.forEach((entry) => {
    if (!groupedByDay[entry.day]) groupedByDay[entry.day] = []
    groupedByDay[entry.day].push(entry)
  })

  // Optional: sort periods inside each day by order
  for (const day in groupedByDay) {
    groupedByDay[day].sort((a, b) => (a.period.order || 0) - (b.period.order || 0))
  }

  return {
    teacherId,
    // academicSessionId,
    allPeriods, // raw list of all periods (optional)
    // schedule,        // full flat list (period × day)
    groupedByDay, // days with full periods + optional schedule
  }
}

module.exports.deleteTimetable = async (schoolId, classId, sectionId) => {
  const result = await Timetable.deleteOne({ schoolId, classId, sectionId })
  if (result.deletedCount === 0) throw new AppError(404, 'Timetable not found')
  return { deleted: true }
}
