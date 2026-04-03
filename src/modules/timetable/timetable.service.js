const Period = require('./period.model')
const Timetable = require('./timetable.model')
const Class = require('../class/class.model')
const Section = require('../section/section.model')
const Subject = require('../subject/subject.model')
// const Teacher = require('../teacher/teacher.model')
const { AppError } = require('../../utils/AppError')

// -------------------- Period Management --------------------
module.exports.createPeriod = async (data, schoolId) => {
  const { academicSessionId, name, startTime, endTime, order } = data
  // Check order uniqueness per school+session
  const existing = await Period.findOne({ schoolId, academicSessionId, order })
  if (existing) throw new AppError(409, `Period with order ${order} already exists`)
  return Period.create({ schoolId, academicSessionId, name, startTime, endTime, order })
}

module.exports.getPeriods = async (schoolId, academicSessionId) => {
  return Period.find({ schoolId, academicSessionId }).sort('order')
}

module.exports.updatePeriod = async (periodId, data, schoolId) => {
  const period = await Period.findOne({ _id: periodId, schoolId })
  if (!period) throw new AppError(404, 'Period not found')
  Object.assign(period, data)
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
      'entries.day': day,
      'entries.periodId': periodId,
      'entries.teacherId': teacherId,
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

  // Validate class & section
  const classDoc = await Class.findOne({ _id: classId, schoolId })
  if (!classDoc) throw new AppError(404, 'Class not found')
  const sectionDoc = await Section.findOne({ _id: sectionId, schoolId, classId })
  if (!sectionDoc) throw new AppError(404, 'Section not found or not linked to class')

  // Validate all referenced periods, subjects, teachers
  for (const entry of entries) {
    const period = await Period.findOne({ _id: entry.periodId, schoolId, academicSessionId })
    if (!period)
      throw new AppError(404, `Period ${entry.periodId} not found for this school/session`)
    const subject = await Subject.findOne({ _id: entry.subjectId, schoolId })
    if (!subject) throw new AppError(404, `Subject ${entry.subjectId} not found`)
    const teacher = await Teacher.findOne({ _id: entry.teacherId, schoolId })
    if (!teacher) throw new AppError(404, `Teacher ${entry.teacherId} not found`)
  }

  // Check duplicate (day + periodId) inside the same entries
  const keySet = new Set()
  for (const entry of entries) {
    const key = `${entry.day}|${entry.periodId}`
    if (keySet.has(key))
      throw new AppError(422, `Duplicate entry for ${entry.day} period ${entry.periodId}`)
    keySet.add(key)
  }

  // Check teacher clashes across timetables
  const existing = await Timetable.findOne({ schoolId, academicSessionId, classId, sectionId })
  await checkTeacherClash(schoolId, academicSessionId, entries, existing?._id)

  // Upsert timetable
  const timetable = await Timetable.findOneAndUpdate(
    { schoolId, academicSessionId, classId, sectionId },
    { $set: { entries } },
    { upsert: true, new: true }
  )
  return timetable
}

module.exports.getTimetable = async (schoolId, academicSessionId, classId, sectionId) => {
  const timetable = await Timetable.findOne({ schoolId, academicSessionId, classId, sectionId })
    .populate('entries.periodId', 'name startTime endTime order')
    .populate('entries.subjectId', 'name')
    .populate('entries.teacherId', 'name')
  if (!timetable) throw new AppError(404, 'Timetable not found')
  return timetable
}

module.exports.deleteTimetable = async (schoolId, academicSessionId, classId, sectionId) => {
  const result = await Timetable.deleteOne({ schoolId, academicSessionId, classId, sectionId })
  if (result.deletedCount === 0) throw new AppError(404, 'Timetable not found')
  return { deleted: true }
}
