const Assignment = require('./assignment.model.js')
const Subject = require('../class/subject.model.js')
const Class = require('../class/class.model.js')
const User = require('../user/user.model.js')
const Section = require('../class/section.model.js')
const { uploadToCloudinary } = require('../../utils/cloudinary/upload.js')

// const { uploadToCloudinary } = require('../../../middleware/uploadToCloudinary.middleware.js')

module.exports = {
  uploadAssignment: async (
    teacherId,
    schoolId,
    classId,
    sectionId,
    subjectId,
    title,
    description,
    dueDate,
    file
  ) => {
    try {
      // ✅ VALIDATIONS
      if (!teacherId) return { success: false, message: 'TEACHER_ID_REQUIRED' }
      if (!schoolId) return { success: false, message: 'SCHOOL_ID_REQUIRED' }
      if (!classId) return { success: false, message: 'CLASS_ID_REQUIRED' }
      if (!sectionId) return { success: false, message: 'SECTION_ID_REQUIRED' }
      if (!subjectId) return { success: false, message: 'SUBJECT_ID_REQUIRED' }
      if (!title) return { success: false, message: 'TITLE_REQUIRED' }
      if (!dueDate) return { success: false, message: 'DUE_DATE_REQUIRED' }
      if (!file) return { success: false, message: 'ASSIGNMENT_FILE_REQUIRED' }

      // ✅ USER (Teacher)
      const user = await User.findById(teacherId)
      if (!user) {
        return { success: false, message: 'TEACHER_NOT_FOUND' }
      }

      // ✅ CLASS
      const classExists = await Class.findOne({ _id: classId, schoolId })
      if (!classExists) {
        return { success: false, message: 'CLASS_NOT_FOUND' }
      }

      // ✅ SECTION
      const sectionExists = await Section.findOne({ _id: sectionId, classId })
      if (!sectionExists) {
        return { success: false, message: 'SECTION_NOT_FOUND' }
      }

      // ✅ SUBJECT
      const subjectExists = await Subject.findById(subjectId)
      if (!subjectExists) {
        return { success: false, message: 'SUBJECT_NOT_FOUND' }
      }

      // ✅ DUPLICATE
      const duplicate = await Assignment.findOne({
        title: { $regex: new RegExp(`^${title}$`, 'i') },
        uploadedBy: teacherId,
        classId,
        sectionId,
      })

      if (duplicate) {
        return { success: false, message: 'ASSIGNMENT_ALREADY_EXISTS' }
      }

      // 🔥 CLOUDINARY UPLOAD
      const cloudFile = await uploadToCloudinary(
        file.path, // comes from attachFilePath
        'assignments'
      )

      // ✅ SAVE
      const assignment = new Assignment({
        schoolId,
        classId,
        sectionId,
        subjectId,
        uploadedBy: teacherId,
        title,
        description,
        dueDate,
        fileUrl: cloudFile,
      })

      const saved = await assignment.save()

      return {
        success: true,
        message: 'ASSIGNMENT_UPLOADED_SUCCESSFULLY',
        data: saved,
      }
    } catch (error) {
      console.log(error)
      return {
        success: false,
        message: 'ASSIGNMENT_UPLOAD_FAILED',
      }
    }
  },

  getAssignments: async (
    teacherId,
    schoolId,
    academicSessionId,
    classId,
    sectionId,
    subjectId,
    keyword,
    page = 1,
    limit = 10
  ) => {
    try {
      if (!teacherId) return { success: false, message: 'TEACHER_ID_REQUIRED' }
      if (!schoolId) return { success: false, message: 'SCHOOL_ID_REQUIRED' }

      const matchQuery = {
        schoolId,
        uploadedBy: teacherId,
      }

      if (academicSessionId) matchQuery.academicSessionId = academicSessionId
      if (classId) matchQuery.classId = classId
      if (sectionId) matchQuery.sectionId = sectionId
      if (subjectId) matchQuery.subjectId = subjectId

      if (keyword) {
        const regex = new RegExp(keyword, 'i')
        matchQuery.$or = [{ title: regex }, { description: regex }]
      }

      const skip = (page - 1) * limit

      const assignments = await Assignment.find(matchQuery)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)

      const totalDocs = await Assignment.countDocuments(matchQuery)

      return {
        success: true,
        message: 'ASSIGNMENTS_FETCHED_SUCCESSFULLY',
        data: {
          docs: assignments,
          totalDocs,
          page,
          limit,
          totalPages: Math.ceil(totalDocs / limit),
        },
      }
    } catch (error) {
      console.log(error)
      return { success: false, message: 'GET_ASSIGNMENTS_FAILED', data: {} }
    }
  },

  deleteAssignment: async (teacherId, schoolId, assignmentId) => {
    try {
      if (!assignmentId) return { success: false, message: 'ASSIGNMENT_ID_REQUIRED' }

      const assignment = await Assignment.findOne({
        _id: assignmentId,
        uploadedBy: teacherId,
        schoolId,
      })

      if (!assignment) return { success: false, message: 'ASSIGNMENT_NOT_FOUND' }

      await Assignment.deleteOne({ _id: assignmentId })

      return { success: true, message: 'ASSIGNMENT_DELETED_SUCCESSFULLY', data: assignment }
    } catch (error) {
      console.log(error)
      return { success: false, message: 'DELETE_ASSIGNMENT_FAILED', data: {} }
    }
  },

  updateAssignment: async (
    teacherId,
    schoolId,
    assignmentId,
    classId,
    sectionId,
    subjectId,
    title,
    description,
    dueDate,
    file
  ) => {
    try {
      if (!assignmentId) return { success: false, message: 'ASSIGNMENT_ID_REQUIRED' }

      const assignment = await Assignment.findOne({
        _id: assignmentId,
        uploadedBy: teacherId,
        schoolId,
      })
      if (!assignment) return { success: false, message: 'ASSIGNMENT_NOT_FOUND' }

      if (classId) assignment.classId = classId
      if (sectionId) assignment.sectionId = sectionId
      if (subjectId) assignment.subjectId = subjectId
      if (title) assignment.title = title
      if (description) assignment.description = description
      if (dueDate) assignment.dueDate = dueDate

      if (file) {
        const cloudFile = await uploadToCloudinary(file.path, 'assignments')
        assignment.fileUrl = cloudFile
      }

      const updated = await assignment.save()

      return { success: true, message: 'ASSIGNMENT_UPDATED_SUCCESSFULLY', data: updated }
    } catch (error) {
      console.log(error)
      return { success: false, message: 'UPDATE_ASSIGNMENT_FAILED', data: {} }
    }
  },
}
