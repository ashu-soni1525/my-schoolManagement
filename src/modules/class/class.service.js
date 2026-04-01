const Class = require('../class/class.model.js')
const { default: mongoose } = require('mongoose')
const Section = require('../class/section.model.js')
// const VALID_SECTIONS = ["A", "B", "C", "D"];
const { getAllClassesPipeline } = require('../../utils/pipeline.js')
// const Subject = require("../../");
// const { getPaginationArrayJs } = require("../../../utils/helper.js")

const adminClassService = {
  addClass: async (classData, schoolId) => {
    try {
      let { name, streams, academicSessionId } = classData

      if (name === '11' || name === '12') {
        if (!streams) {
          return { success: false, message: 'Stream required.' }
        }
      } else {
        streams = undefined
      }

      const existingClass = await Class.findOne({
        schoolId,
        academicSessionId,
        name,
        streams,
      })

      if (existingClass) {
        return {
          success: false,
          message: 'Class already exists for this academic session.',
        }
      }

      const newClass = await Class.create({
        schoolId,
        academicSessionId: classData.academicSessionId,
        name,
        streams,
      })

      await Section.create({
        schoolId,
        name: 'A',
        classId: newClass._id,
      })

      return {
        success: true,
        message: 'Class created successfully.',
        newClass,
      }
    } catch (error) {
      console.error(error)

      if (error.code === 11000) {
        return {
          success: false,
          message: 'Class with the same name and stream already exists.',
        }
      }

      return { success: false, message: 'Registration failed.' }
    }
  },

  updateClass: async (classData, classId, schoolId) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(classId)) {
        return { success: false, message: 'Class id is invalid.' }
      }

      const existingClass = await Class.findOne({
        _id: classId,
        schoolId,
      })

      if (!existingClass) {
        return { success: false, message: 'Class not found.' }
      }

      const update = {}
      const unset = {}

      const oldName = existingClass.name
      const newName = classData.name || existingClass.name

      const isOldSenior = ['11', '12'].includes(oldName)
      const isNewSenior = ['11', '12'].includes(newName)

      if (classData.name) update.name = classData.name
      if (classData.section) update.section = classData.section.toUpperCase()
      if (classData.startTime) update.startTime = classData.startTime
      if (classData.endTime) update.endTime = classData.endTime

      if (isOldSenior && !isNewSenior) {
        return {
          success: false,
          message: 'Cannot change from 11/12 to non-senior class',
        }
      }

      if (!isOldSenior && isNewSenior) {
        if (!classData.streams) {
          return {
            success: false,
            message: 'Streams are required for 11th and 12th.',
          }
        }
        update.streams = classData.streams
      }

      if (isNewSenior && classData.streams) {
        update.streams = classData.streams
      }

      if (!isNewSenior) {
        unset.streams = ''
      }

      const finalSection = update.section || existingClass.section
      const finalStreams = update.streams || existingClass.streams

      const duplicateClass = await Class.findOne({
        schoolId,
        academicSessionId: existingClass.academicSessionId,
        name: newName,
        section: finalSection,
        streams: finalStreams,
        _id: { $ne: classId },
      })

      if (duplicateClass) {
        return {
          success: false,
          message:
            'Class already exists with the same name, section and stream for this academic session.',
        }
      }

      const updateQuery = {}

      if (Object.keys(update).length > 0) {
        updateQuery.$set = update
      }

      if (Object.keys(unset).length > 0) {
        updateQuery.$unset = unset
      }

      const result = await Class.findByIdAndUpdate(classId, updateQuery, { new: true })

      return {
        success: true,
        message: 'Class updated successfully.',
        data: result,
      }
    } catch (error) {
      console.error('Error updating class:', error)

      return {
        success: false,
        message: 'Class update failed.',
      }
    }
  },

  getAllClasses: async (schoolId, { page, limit, name }) => {
    const match = {
      schoolId: new mongoose.Types.ObjectId(schoolId),
    }

    if (name) {
      match.name = { $regex: name, $options: 'i' }
    }

    const skip = (page - 1) * limit

    const pipeline = getAllClassesPipeline(match, skip, limit)

    const classes = await Class.aggregate(pipeline)

    const total = await Class.countDocuments(match)

    return {
      data: classes,
      pagination: {
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
      },
    }
  },

  deleteClass: async (classId, schoolId) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(classId)) {
        return { success: false, message: 'Class id is invalid' }
      }

      const existingClass = await Class.findOne({
        _id: classId,
        schoolId,
      })

      if (!existingClass) {
        return { success: false, message: 'Class not found' }
      }

      // 1️⃣ Delete Sections
      await Section.deleteMany({
        classId: classId,
        schoolId,
      })

      // 2️⃣ Delete Subjects (optional)
      // await Subject.deleteMany({
      //   classId: classId,
      //   schoolId
      // })

      // 3️⃣ Delete Class
      await Class.deleteOne({
        _id: classId,
        schoolId,
      })

      return {
        success: true,
        message: 'Class and all associated sections deleted successfully.',
      }
    } catch (error) {
      console.log('Error deleting class:', error)

      return {
        success: false,
        message: 'Class deletion failed.',
      }
    }
  },
}

module.exports = adminClassService
