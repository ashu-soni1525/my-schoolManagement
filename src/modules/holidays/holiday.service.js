const Holiday = require('./holiday.model')
const { AppError } = require('../../utils/AppError')

// Helper to get day name from date
const getDayName = (date) => {
  return new Date(date).toLocaleDateString('en-US', { weekday: 'long' })
}

module.exports = {
  createHoliday: async (data, schoolId) => {
    const { date, title, description } = data

    if (!date || !title) {
      throw new AppError(400, 'academicSessionId, date, and title are required')
    }

    const day = getDayName(date)

    const existing = await Holiday.findOne({ schoolId, date })
    if (existing) {
      throw new AppError(409, 'Holiday already exists on this date for the academic session')
    }

    const holiday = await Holiday.create({
      schoolId,
      date,
      day,
      title,
      description,
    })

    return holiday
  },

  getHolidays: async (schoolId, page = 1, limit = 10, search = '') => {
    const filter = { schoolId }

    if (search && typeof search === 'string' && search.trim()) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') // escape regex special chars
      filter.$or = [
        { title: { $regex: escapedSearch, $options: 'i' } },
        { description: { $regex: escapedSearch, $options: 'i' } },
      ]
    }

    const skip = (page - 1) * limit
    const [holidays, total] = await Promise.all([
      Holiday.find(filter).sort({ date: 1 }).skip(skip).limit(Number(limit)),
      Holiday.countDocuments(filter),
    ])

    return {
      holidays,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / limit),
      },
    }
  },

  getHolidayById: async (id, schoolId) => {
    const holiday = await Holiday.findOne({ _id: id, schoolId })
    if (!holiday) throw new AppError(404, 'Holiday not found')
    return holiday
  },

  updateHoliday: async (id, data, schoolId) => {
    const holiday = await Holiday.findOne({ _id: id, schoolId })
    if (!holiday) throw new AppError(404, 'Holiday not found')

    const { date, title, description } = data

    if (date && date !== holiday.date) {
      const newDay = getDayName(date)
      holiday.date = date
      holiday.day = newDay
    }

    const existing = await Holiday.findOne({
      schoolId,
      date: holiday.date,
      _id: { $ne: id },
    })
    if (existing) throw new AppError(409, 'Another holiday exists on this date')

    if (title) holiday.title = title
    if (description !== undefined) holiday.description = description

    await holiday.save()
    return holiday
  },

  // Delete holiday
  deleteHoliday: async (id, schoolId) => {
    const holiday = await Holiday.findOneAndDelete({ _id: id, schoolId })
    if (!holiday) throw new AppError(404, 'Holiday not found')
    return { message: 'Holiday deleted successfully' }
  },
}
