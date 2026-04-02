const Class = require('../class/class.model.js')
const { default: mongoose } = require('mongoose')
const Section = require('../class/section.model.js')
// const VALID_SECTIONS = ["A", "B", "C", "D"];
const { getAllClassesPipeline } = require('../../utils/pipeline.js')
const Subject = require('../class/subject.model.js')
const { getPaginationArrayJs } = require('../../utils/helpers.js')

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

  //////////////----------section service------------------////////////////

  createSection: async (data, schoolId) => {
    try {
      const { name, classId } = data

      if (!name || !classId) {
        return { success: false, message: 'Name class required' }
      }

      const classExists = await Class.findOne({ _id: classId, schoolId })
      if (!classExists) {
        return { success: false, message: 'class not found' }
      }

      const allowedSections = ['A', 'B', 'C', 'D']
      if (!allowedSections.includes(name)) {
        return { success: false, message: 'Invalid section name' }
      }

      const existingSection = await Section.findOne({ classId, name })
      if (existingSection) {
        return {
          success: false,
          message: `SECTION_${name}_ALREADY_EXISTS_FOR_THIS_CLASS`,
        }
      }

      const section = await Section.create({
        name,
        classId,
        schoolId,
      })

      return {
        success: true,
        message: 'SECTION_CREATED',
        data: section,
      }
    } catch (error) {
      console.log('SERVICE ERROR:', error)

      if (error.code === 11000) {
        return { success: false, message: 'SECTION_ALREADY_EXISTS' }
      }

      return { success: false, message: 'SECTION_CREATION_FAILED' }
    }
  },

  getSections: async (schoolId, filters, pagination) => {
    try {
      const { classId, academicSessionId } = filters
      const { page, limit } = pagination

      const pipeline = [
        {
          $match: {
            schoolId: new mongoose.Types.ObjectId(schoolId),
          },
        },
        {
          $lookup: {
            from: 'classes',
            localField: 'classId',
            foreignField: '_id',
            as: 'class',
          },
        },
        {
          $unwind: {
            path: '$class',
            preserveNullAndEmptyArrays: true,
          },
        },
      ]

      if (classId) {
        pipeline.push({
          $match: {
            classId: new mongoose.Types.ObjectId(classId),
          },
        })
      }

      if (academicSessionId) {
        pipeline.push({
          $match: {
            'class.academicSessionId': new mongoose.Types.ObjectId(academicSessionId),
          },
        })
      }

      pipeline.push(
        {
          $project: {
            name: 1,
            classId: 1,
            'class.name': 1,
            'class.academicSessionId': 1,
          },
        },
        {
          $sort: { createdAt: -1 },
        },
        ...getPaginationArrayJs(page, limit)
      )

      const result = await Section.aggregate(pipeline)

      return {
        success: true,
        message: 'section fetched successfully',
        data: result[0] || {
          docs: [],
          totalDocs: 0,
          limit,
          page,
          totalPages: 0,
        },
      }
    } catch (error) {
      console.log('service error:', error)

      return { success: false, message: 'Section fetched failed' }
    }
  },

  updateSection: async (_id, schoolId, data) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(_id))
        return { success: false, message: 'Section id not valid' }

      if (!mongoose.Types.ObjectId.isValid(data.classId))
        return { success: false, message: 'Class id not valid' }

      const sectionExists = await Section.findOne({
        classId: data.classId,
        schoolId,
        name: data.name,
      })

      if (sectionExists) {
        return { success: false, message: 'Section name already exist' }
      }

      const section = await Section.findOne({ _id, schoolId })

      if (!section) return { success: false, message: 'Section not found' }

      if (data.classId) {
        const classExists = await Class.findOne({
          _id: data.classId,
          schoolId,
        })

        if (!classExists) {
          return { success: false, message: 'Class not found' }
        }
      }

      const updatedSection = await Section.findOneAndUpdate(
        { _id, schoolId },
        { $set: data },
        { new: true, runValidators: true }
      )

      return {
        success: true,
        message: 'Section updated successfully',
        data: updatedSection,
      }
    } catch (error) {
      console.log('error while updating section :', error.message)

      return { success: false, message: 'Section updated failed' }
    }
  },

  deleteSection: async (_id, schoolId) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(_id))
        return { success: false, message: 'Section id is invalid' }

      const section = await Section.findOne({
        _id,
        schoolId,
      })

      if (!section) {
        return { success: false, message: 'Section not found' }
      }

      await Section.deleteOne({
        _id,
        schoolId,
      })

      return {
        success: true,
        message: 'Section deleted successfully',
      }
    } catch (error) {
      console.log('error while deleting section :', error)

      return { success: false, message: 'Section deleted failed' }
    }
  },

  //////////////----------subject service------------------////////////////

  addSubjects: async (subjectData, schoolId, isActive) => {
    try {
      const { name, description } = subjectData

      if (!name || !name.trim()) {
        return { success: false, message: 'Subject name required' }
      }

      const subjectName = name.trim()

      const existingSubject = await Subject.findOne({
        schoolId,
        name: { $regex: `^${subjectName}$`, $options: 'i' },
      })

      if (existingSubject) {
        return {
          success: false,
          message: 'Subject with the same name already exists',
        }
      }

      const newSubject = await Subject.create({
        schoolId,
        name: subjectName,
        description: description?.trim() || '',
        isActive: isActive !== undefined ? isActive : true,
      })

      return {
        success: true,
        message: 'Subject created successfully',
        data: newSubject,
      }
    } catch (error) {
      console.log(error)

      return {
        success: false,
        message: 'Subject creation failed',
      }
    }
  },

  updateSubject: async (subjectData, subjectId, schoolId) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(subjectId)) {
        return { success: false, message: 'Subject id not valid' }
      }

      const subject = await Subject.findOne({ _id: subjectId, schoolId })

      if (!subject) {
        return { success: false, message: 'Subject not found' }
      }

      const update = {}

      if (subjectData.name && subjectData.name.trim()) {
        update.name = subjectData.name.trim()
      }

      if (subjectData.description !== undefined) {
        update.description = subjectData.description.trim()
      }

      if (Object.keys(update).length === 0) {
        return { success: false, message: 'Nothing to update' }
      }

      const finalName = update.name || subject.name

      const duplicateSubject = await Subject.findOne({
        schoolId,
        name: { $regex: `^${finalName}$`, $options: 'i' },
        _id: { $ne: subjectId },
      })

      if (duplicateSubject) {
        return {
          success: false,
          message: 'Subject already exists in the class',
        }
      }

      const updatedSubject = await Subject.findByIdAndUpdate(
        subjectId,
        { $set: update },
        { new: true }
      )

      return {
        success: true,
        message: 'Subject updated successfully',
        data: updatedSubject,
      }
    } catch (error) {
      console.log(error)

      return {
        success: false,
        message: 'Subject update failed',
      }
    }
  },

  getSubjects: async (schoolId, page = 1, limit = 10, name = '') => {
    try {
      page = Math.max(parseInt(page, 10) || 1, 1)
      limit = Math.max(parseInt(limit, 10) || 10, 1)

      const filter = {
        schoolId: new mongoose.Types.ObjectId(schoolId),
      }

      if (name) {
        filter.name = { $regex: name, $options: 'i' }
      }

      const total = await Subject.countDocuments(filter)

      const subjects = await Subject.find(filter)
        .sort({ name: 1 })
        .skip((page - 1) * limit)
        .limit(limit)

      return {
        success: true,
        message: 'Subject fetched successfully',
        subjects,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      }
    } catch (error) {
      console.error('Error while getting subjects:', error)

      return {
        success: false,
        message: 'error while fetching subjects',
      }
    }
  },

  deleteSubject: async (_id, schoolId) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(_id)) {
        return { success: false, message: 'Subject id not valid' }
      }

      const subject = await Subject.findOne({ _id, schoolId })

      if (!subject) {
        return { success: false, message: 'subject not found' }
      }

      await Class.updateMany({ schoolId, subjects: _id }, { $pull: { subjects: _id } })

      await Subject.findOneAndDelete({ _id, schoolId })

      return {
        success: true,
        message: 'subject deleted successfully',
      }
    } catch (error) {
      console.log('error while deleting subject:', error.message)

      return {
        success: false,
        message: 'subject deleted failed',
      }
    }
  },

  //////////////----------assign subjects in class service------------------////////////////

  updateSubjectsOfClass: async (classId, subjectIds, schoolId) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(classId)) {
        return { success: false, message: 'INVALID_CLASS_ID' }
      }

      if (!Array.isArray(subjectIds) || subjectIds.length === 0) {
        return { success: false, message: 'SUBJECT_IDS_REQUIRED' }
      }

      const existingClass = await Class.findOne({ _id: classId, schoolId })

      if (!existingClass) {
        return { success: false, message: 'CLASS_NOT_FOUND' }
      }

      const validSubjectIds = subjectIds.filter((id) => mongoose.Types.ObjectId.isValid(id))

      const subjects = await Subject.find({
        _id: { $in: validSubjectIds },
        schoolId,
      })

      if (subjects.length !== validSubjectIds.length) {
        return {
          success: false,
          message: 'ONE_OR_MORE_SUBJECTS_NOT_FOUND',
        }
      }

      const updatedClass = await Class.findByIdAndUpdate(
        classId,
        { subjects: validSubjectIds },
        { new: true }
      ).populate('subjects')

      return {
        success: true,
        message: 'CLASS_SUBJECTS_UPDATED_SUCCESSFULLY',
        data: updatedClass,
      }
    } catch (error) {
      console.log(error)

      return {
        success: false,
        message: 'UPDATE_CLASS_SUBJECTS_FAILED',
      }
    }
  },

  getSubjectsOfClass: async (classId, schoolId) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(classId)) {
        return { success: false, message: 'INVALID_CLASS_ID' }
      }

      const existingClass = await Class.findOne({ _id: classId, schoolId }).populate('subjects')

      if (!existingClass) {
        return { success: false, message: 'CLASS_NOT_FOUND' }
      }

      return {
        success: true,
        message: 'CLASS_SUBJECTS_FETCHED_SUCCESSFULLY',
        data: existingClass.subjects,
      }
    } catch (error) {
      console.log(error)

      return { success: false, message: 'FETCH_CLASS_SUBJECTS_FAILED' }
    }
  },

  removeSubjectsFromClass: async (classId, subjectIds, schoolId) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(classId)) {
        return { success: false, message: 'INVALID_CLASS_ID' }
      }

      if (!Array.isArray(subjectIds) || subjectIds.length === 0) {
        return { success: false, message: 'SUBJECT_IDS_REQUIRED' }
      }

      const existingClass = await Class.findOne({ _id: classId, schoolId })

      if (!existingClass) {
        return { success: false, message: 'CLASS_NOT_FOUND' }
      }

      const validSubjectIds = subjectIds.filter((id) => mongoose.Types.ObjectId.isValid(id))

      if (validSubjectIds.length === 0) {
        return { success: false, message: 'INVALID_SUBJECT_IDS' }
      }

      const updatedClass = await Class.findByIdAndUpdate(
        classId,
        {
          $pull: {
            subjects: { $in: validSubjectIds },
          },
        },
        { new: true }
      ).populate('subjects')

      return {
        success: true,
        message: 'SUBJECTS_REMOVED_FROM_CLASS_SUCCESSFULLY',
        data: updatedClass,
      }
    } catch (error) {
      console.log(error)

      return {
        success: false,
        message: 'REMOVE_SUBJECTS_FROM_CLASS_FAILED',
      }
    }
  },
  toggleSubjectStatus: async (subjectId, schoolId) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(subjectId)) {
        return { success: false, message: 'SUBJECT_ID_NOT_VALID' }
      }

      const subject = await Subject.findOne({
        _id: subjectId,
        schoolId,
      })

      if (!subject) {
        return { success: false, message: 'SUBJECT_NOT_FOUND' }
      }

      // ✅ TOGGLE STRING STATUS
      subject.status = subject.status === 'active' ? 'inactive' : 'active'

      await subject.save()

      return {
        success: true,
        message: `SUBJECT_${subject.status.toUpperCase()}`,
        data: subject,
      }
    } catch (error) {
      console.log(error)

      return {
        success: false,
        message: 'TOGGLE_SUBJECT_STATUS_FAILED',
      }
    }
  },
}

module.exports = adminClassService
