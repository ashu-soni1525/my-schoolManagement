const Class = require('../class/class.model.js')
const { default: mongoose } = require('mongoose')
const Section = require('../class/section.model.js')
// const VALID_SECTIONS = ["A", "B", "C", "D"];
const { getAllClassesPipeline, getClassByIdPipeline } = require('../../utils/pipeline.js')
const Subject = require('../class/subject.model.js')
const { getPaginationArrayJs } = require('../../utils/helpers.js')
const User = require('../user/user.model.js')
const roleModel = require('../user/role.model.js')
const Staff = require('../staff/staff.model.js')
const classSubjectModel = require('../class/teacher.class.sub.model.js')
const Enrollment = require('../../modules/student/enrollment.model.js')
const StudentPayment = require('../../models/studentPayments.model.js')

const adminClassService = {
  addClass: async (classData, schoolId) => {
    try {
      let { name, academicSessionId } = classData

      const existingClass = await Class.findOne({
        schoolId,
        academicSessionId,
        name,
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

      const newName = classData.name || existingClass.name

      if (classData.name) update.name = classData.name
      if (classData.section) update.section = classData.section.toUpperCase()
      if (classData.startTime) update.startTime = classData.startTime
      if (classData.endTime) update.endTime = classData.endTime

      const finalSection = update.section || existingClass.section

      // ✅ Duplicate check (no streams)
      const duplicateClass = await Class.findOne({
        schoolId,
        academicSessionId: existingClass.academicSessionId,
        name: newName,
        section: finalSection,
        _id: { $ne: classId },
      })

      if (duplicateClass) {
        return {
          success: false,
          message: 'Class already exists with the same name and section for this academic session.',
        }
      }

      const result = await Class.findByIdAndUpdate(classId, { $set: update }, { new: true })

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
  getClassById: async (schoolId, classId) => {
    const match = {
      _id: new mongoose.Types.ObjectId(classId),
      schoolId: new mongoose.Types.ObjectId(schoolId),
    }

    const pipeline = getClassByIdPipeline(match)

    const result = await Class.aggregate(pipeline)

    return result[0] || null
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
        message: 'Section created successfully',
        data: section,
      }
    } catch (error) {
      console.log('An internal server error occurred.', error)

      if (error.code === 11000) {
        return { success: false, message: 'Section already exist' }
      }

      return { success: false, message: 'Section creation filed' }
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
  getSectionById: async (schoolId, sectionId) => {
    try {
      const pipeline = [
        {
          $match: {
            _id: new mongoose.Types.ObjectId(sectionId),
            schoolId: new mongoose.Types.ObjectId(schoolId),
          },
        },

        // -------- CLASS LOOKUP --------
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

        // -------- OPTIONAL: SUBJECTS INSIDE CLASS --------
        {
          $lookup: {
            from: 'subjects',
            localField: 'class.subjects',
            foreignField: '_id',
            as: 'class.subjects',
          },
        },

        // -------- CLEAN NULL --------
        {
          $addFields: {
            class: { $ifNull: ['$class', {}] },
          },
        },

        // -------- PROJECT --------
        {
          $project: {
            name: 1,
            classId: 1,
            createdAt: 1,
            'class._id': 1,
            'class.name': 1,
            'class.academicSessionId': 1,
            'class.subjects': 1,
          },
        },
      ]

      const result = await Section.aggregate(pipeline)

      return {
        success: true,
        message: 'Section fetched successfully',
        data: result[0] || null,
      }
    } catch (error) {
      console.log('service error:', error)

      return {
        success: false,
        message: 'Section fetch failed',
      }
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
        return { success: false, message: 'Invalid class id' }
      }

      if (!Array.isArray(subjectIds) || subjectIds.length === 0) {
        return { success: false, message: 'Subject ids are required' }
      }

      const existingClass = await Class.findOne({ _id: classId, schoolId })

      if (!existingClass) {
        return { success: false, message: 'Class not found' }
      }

      const validSubjectIds = subjectIds.filter((id) => mongoose.Types.ObjectId.isValid(id))

      const subjects = await Subject.find({
        _id: { $in: validSubjectIds },
        schoolId,
      })

      if (subjects.length !== validSubjectIds.length) {
        return {
          success: false,
          message: 'One or more subjects not found',
        }
      }

      const updatedClass = await Class.findByIdAndUpdate(
        classId,
        { subjects: validSubjectIds },
        { new: true }
      ).populate('subjects')

      return {
        success: true,
        message: 'Class subjects updated successfully',
        data: updatedClass,
      }
    } catch (error) {
      console.log(error)

      return {
        success: false,
        message: 'Failed to update class subjects',
      }
    }
  },

  getSubjectsOfClass: async (classId, schoolId) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(classId)) {
        return { success: false, message: 'Invalid class id' }
      }

      const existingClass = await Class.findOne({ _id: classId, schoolId }).populate('subjects')

      if (!existingClass) {
        return { success: false, message: 'Class not found.' }
      }

      return {
        success: true,
        message: ' Class subjects fetched successfully',
        data: existingClass.subjects,
      }
    } catch (error) {
      console.log(error)

      return { success: false, message: 'Failed to fetch class subjects.' }
    }
  },

  removeSubjectsFromClass: async (classId, subjectIds, schoolId) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(classId)) {
        return { success: false, message: 'Invalid class id.' }
      }

      if (!Array.isArray(subjectIds) || subjectIds.length === 0) {
        return { success: false, message: 'Invalid subject ids.' }
      }

      const existingClass = await Class.findOne({ _id: classId, schoolId })

      if (!existingClass) {
        return { success: false, message: 'Class not found.' }
      }

      const validSubjectIds = subjectIds.filter((id) => mongoose.Types.ObjectId.isValid(id))

      if (validSubjectIds.length === 0) {
        return { success: false, message: 'Invalid subject ids.' }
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
        message: 'Subjects removed from class successfully',
        data: updatedClass,
      }
    } catch (error) {
      console.log(error)

      return {
        success: false,
        message: 'Failed to remove subjects from class',
      }
    }
  },
  toggleSubjectStatus: async (subjectId, schoolId) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(subjectId)) {
        return { success: false, message: 'Subject id is not valid' }
      }

      const subject = await Subject.findOne({
        _id: subjectId,
        schoolId,
      })

      if (!subject) {
        return { success: false, message: 'Subject not found' }
      }

      // ✅ TOGGLE STRING STATUS
      subject.status = subject.status === 'active' ? 'inactive' : 'active'

      await subject.save()

      return {
        success: true,
        message: `Subject ${subject.status.toLowerCase()}`,
        data: subject,
      }
    } catch (error) {
      console.log(error)

      return {
        success: false,
        message: 'Failed to toggle subject status',
      }
    }
  },
  //////////////----------MAKE CLASS TEACHER ------------------////////////////
  assignClassTeacher: async (userId, classId, sectionId, schoolId) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return { success: false, message: 'Invalid user id.' }
      }

      if (!mongoose.Types.ObjectId.isValid(classId)) {
        return { success: false, message: 'Invalid class id.' }
      }

      if (!mongoose.Types.ObjectId.isValid(sectionId)) {
        return { success: false, message: 'Invalid section id.' }
      }

      const section = await Section.findOne({
        _id: sectionId,
        classId: classId,
        schoolId: schoolId,
      })

      if (!section) {
        return { success: false, message: 'Section not found in this class.' }
      }

      const user = await User.findById(userId)
      if (!user) {
        return { success: false, message: 'User not found' }
      }

      const existing = await Section.findOne({
        classTeacherId: userId,
      })

      if (existing) {
        return {
          success: false,
          message: 'Teacher already assigned to another section',
        }
      }

      section.classTeacher = userId
      await section.save()

      return {
        success: true,
        message: 'Class teacher assigned successfully',
        data: section,
      }
    } catch (error) {
      console.log(error)

      return {
        success: false,
        message: 'Failed to assign class teacher',
      }
    }
  },
  deleteClassTeacher: async (sectionId) => {
    try {
      const section = await Section.findById(sectionId)

      if (!section) {
        return { success: false, message: 'SECTION_NOT_FOUND' }
      }

      section.classTeacher = null
      await section.save()

      return {
        success: true,
        message: 'CLASS_TEACHER_REMOVED_SUCCESSFULLY',
        data: section,
      }
    } catch (err) {
      console.log(err)
      return { success: false, message: 'DELETE_FAILED' }
    }
  },
  getSectionsWithClassTeacher: async (schoolId, sectionId, skip, limit) => {
    try {
      // ✅ MATCH STAGE (DYNAMIC)
      const matchStage = {
        schoolId: new mongoose.Types.ObjectId(schoolId),
      }

      if (sectionId) {
        matchStage._id = new mongoose.Types.ObjectId(sectionId)
      }

      const pipeline = [
        {
          $match: matchStage,
        },

        // ✅ CLASS JOIN
        {
          $lookup: {
            from: 'classes',
            localField: 'classId',
            foreignField: '_id',
            as: 'classData',
          },
        },
        {
          $unwind: {
            path: '$classData',
            preserveNullAndEmptyArrays: true,
          },
        },

        // ✅ USER JOIN
        {
          $lookup: {
            from: 'users',
            localField: 'classTeacher',
            foreignField: '_id',
            as: 'userData',
          },
        },
        {
          $unwind: {
            path: '$userData',
            preserveNullAndEmptyArrays: true,
          },
        },

        // ✅ STAFF JOIN
        {
          $lookup: {
            from: 'staffs',
            localField: 'classTeacher',
            foreignField: 'user_id',
            as: 'staffData',
          },
        },
        {
          $unwind: {
            path: '$staffData',
            preserveNullAndEmptyArrays: true,
          },
        },

        // ✅ CLEAN RESPONSE
        {
          $project: {
            _id: 1,
            name: 1,
            studentCount: 1,

            class: {
              _id: '$classData._id',
              name: '$classData.name',
            },

            classTeacher: {
              _id: '$userData._id',
              name: '$userData.name',
              email: '$userData.email',
            },

            staff: {
              employee_id: '$staffData.employee_id',
              designation: '$staffData.designation',
              department: '$staffData.department',
              experience: '$staffData.experience',
            },
          },
        },
      ]

      // ✅ APPLY PAGINATION ONLY IF LIST
      if (!sectionId) {
        pipeline.push({ $skip: skip })
        pipeline.push({ $limit: limit })
      }

      const data = await Section.aggregate(pipeline)

      // ✅ SINGLE RESPONSE FIX
      if (sectionId) {
        return {
          data: data[0] || null,
        }
      }

      // ✅ TOTAL COUNT
      const total = await Section.countDocuments({
        schoolId: new mongoose.Types.ObjectId(schoolId),
      })

      return {
        data,
        pagination: {
          total,
          page: Math.floor(skip / limit) + 1,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      }
    } catch (error) {
      console.log(error)
      return {
        data: [],
        pagination: {},
      }
    }
  },

  getAllTeachers: async (schoolId, skip, limit) => {
    try {
      // ✅ STEP 1: GET TEACHER ROLE ID
      const teacherRole = await roleModel.findOne({ name: 'TEACHER' })

      if (!teacherRole) {
        return {
          data: [],
          pagination: {},
          message: 'Teacher role not found',
        }
      }

      const matchStage = {
        school_id: new mongoose.Types.ObjectId(schoolId),
        roleId: teacherRole._id, // ✅ AUTO FILTER
      }

      const data = await User.aggregate([
        {
          $match: matchStage,
        },

        // ✅ JOIN STAFF
        {
          $lookup: {
            from: 'staffs',
            localField: '_id',
            foreignField: 'user_id',
            as: 'staffData',
          },
        },
        {
          $unwind: {
            path: '$staffData',
            preserveNullAndEmptyArrays: true,
          },
        },

        // ✅ CLEAN RESPONSE
        {
          $project: {
            _id: 1,
            name: 1,
            email: 1,
            phone: 1,
            status: 1,

            staff: {
              employee_id: '$staffData.employee_id',
              designation: '$staffData.designation',
              department: '$staffData.department',
              experience: '$staffData.experience',
            },
          },
        },

        // ✅ PAGINATION
        { $skip: skip },
        { $limit: limit },
      ])

      // ✅ TOTAL COUNT
      const total = await User.countDocuments(matchStage)

      return {
        data,
        pagination: {
          total,
          page: Math.floor(skip / limit) + 1,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      }
    } catch (error) {
      console.log(error)
      return {
        data: [],
        pagination: {},
      }
    }
  },

  //////////////----------ASSIGN SUBJECT AND CLASS TO TEACHER  ------------------////////////////

  assignSubjectTeacherAdvanced: async ({ schoolId, sectionId, subjectId, teacherId }) => {
    const session = await mongoose.startSession()
    session.startTransaction()

    try {
      // =========================
      // 1️⃣ VALIDATION
      // =========================
      if (!sectionId || !subjectId || !teacherId) {
        throw new Error('REQUIRED_FIELDS_MISSING')
      }

      // =========================
      // 2️⃣ GET SECTION
      // =========================
      const sectionData = await Section.findOne({
        _id: sectionId,
        schoolId,
      }).session(session)

      if (!sectionData) {
        throw new Error('SECTION_NOT_FOUND')
      }
      console.log('Section Data:', sectionData)
      const classId = sectionData.classId

      // =========================
      // 3️⃣ GET CLASS
      // =========================
      const classData = await Class.findOne({
        _id: classId,
        schoolId,
      }).session(session)

      if (!classData) {
        throw new Error('CLASS_NOT_FOUND')
      }

      // =========================
      // 4️⃣ SUBJECT VALIDATION
      // =========================
      const subjectExists = classData.subjects.some((id) => id.toString() === subjectId.toString())

      if (!subjectExists) {
        throw new Error('SUBJECT_NOT_IN_CLASS')
      }

      const subject = await Subject.findById(subjectId).session(session)
      if (!subject) {
        throw new Error('SUBJECT_NOT_FOUND')
      }
      const academicSessionId = classData.academicSessionId

      // =========================
      // 5️⃣ TEACHER VALIDATION
      // =========================
      const teacher = await Staff.findOne({
        user_id: teacherId,
        school_id: schoolId,
        designation: 'Teacher',
        is_deleted: false,
      }).session(session)

      if (!teacher) {
        throw new Error('TEACHER_NOT_FOUND')
      }

      // =========================
      // 6️⃣ UPSERT SUBJECT MAPPING
      // =========================
      const mapping = await classSubjectModel.findOneAndUpdate(
        {
          schoolId,
          classId,
          sectionId,
          subjectId,
          academicSessionId,
        },
        {
          teacherId,
        },
        {
          new: true,
          upsert: true,
          session,
        }
      )

      // =========================
      // 7️⃣ ADD TEACHER TO SECTION
      // =========================
      if (!sectionData.teachers.some((id) => id.toString() === teacherId.toString())) {
        sectionData.teachers.push(teacherId)
        await sectionData.save({ session })
      }

      // =========================
      // 8️⃣ COMMIT
      // =========================
      await session.commitTransaction()
      session.endSession()

      return {
        success: true,
        message: 'SUBJECT_TEACHER_ASSIGNED_SUCCESSFULLY',
        data: mapping,
      }
    } catch (error) {
      await session.abortTransaction()
      session.endSession()

      return {
        success: false,
        message: error.message || 'ASSIGNMENT_FAILED',
      }
    }
  },

  getStudents: async (schoolId, className, section) => {
    try {
      const pipeline = [
        {
          $match: {
            schoolId: new mongoose.Types.ObjectId(schoolId),
          },
        },

        // Join Class
        {
          $lookup: {
            from: "classes",
            localField: "classId",
            foreignField: "_id",
            as: "classData",
          },
        },
        { $unwind: "$classData" },

        // Join Section
        {
          $lookup: {
            from: "sections",
            localField: "sectionId",
            foreignField: "_id",
            as: "sectionData",
          },
        },
        { $unwind: "$sectionData" },

        // Join Student
        {
          $lookup: {
            from: "studentdetails",
            localField: "studentId",
            foreignField: "userId",
            as: "studentData",
          },
        },
        { $unwind: "$studentData" },
      ];

      // Apply class filter (if provided)
      if (className) {
        pipeline.push({
          $match: {
            "classData.name": className,
          },
        });
      }

      // Apply section filter (if provided)
      if (section) {
        pipeline.push({
          $match: {
            "sectionData.name": section,
          },
        });
      }

      // Final projection (like populate select)
      pipeline.push({
        $project: {
          _id: 1,
          schoolId: 1,
          "classId._id": "$classData._id",
          "classId.name": "$classData.name",
          "sectionId._id": "$sectionData._id",
          "sectionId.name": "$sectionData.name",
          "studentId._id": "$studentData._id",
          "studentId.firstName": "$studentData.firstName",
          "studentId.lastName": "$studentData.lastName",
          rollNumber: 1
        },
      });

      const studentData = await Enrollment.aggregate(pipeline);

      return studentData;
    } catch (error) {
      throw error;
    }
  },

  getStudentDetails: async (id) => {
    try {
      const data = await Enrollment.aggregate([
        {
          $match: {
            _id: new mongoose.Types.ObjectId(id),
          },
        },
        {
          $lookup: {
            from: 'studentdetails',
            localField: 'studentId',
            foreignField: 'userId',
            as: 'studentId',
          },
        },
        {
          $unwind: '$studentId',
        },
        {
          $lookup: {
            from: 'feestructures',
            localField: 'classId',
            foreignField: 'classId',
            as: 'feestructure',
          },
        },
        {
          $unwind: '$feestructure',
        },
        {
          $lookup: {
            from: 'classes',
            localField: 'classId',
            foreignField: '_id',
            as: 'classId',
          },
        },
        {
          $unwind: '$classId',
        },
        {
          $lookup: {
            from: 'sections',
            localField: 'sectionId',
            foreignField: '_id',
            as: 'sectionId',
          },
        },
        {
          $unwind: '$sectionId',
        },
        {
          $lookup: {
            from: 'studentpayments',
            let: {
              studentId: '$studentId._id',
              classId: '$classId._id',
              academicSession: '$sessionId',
            },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ['$studentId', '$$studentId'] },
                      { $eq: ['$classId', '$$classId'] },
                      { $eq: ['$academicSession', '$$academicSession'] },
                      { $eq: ['$status', 'SUCCESS'] },
                    ],
                  },
                },
              },
              {
                $group: {
                  _id: null,
                  totalPaid: { $sum: '$amount' },
                },
              },
            ],
            as: 'paymentData',
          },
        },
        {
          $addFields: {
            totalPaid: {
              $ifNull: [{ $arrayElemAt: ['$paymentData.totalPaid', 0] }, 0],
            },
          },
        },
        {
          $addFields: {
            dueAmount: {
              $subtract: [{ $ifNull: ['$feestructure.totalAmount', 0] }, '$totalPaid'],
            },
          },
        },
      ])

      const paymentData = await StudentPayment.find({
        schoolId: data[0].schoolId,
        studentId: data[0].studentId._id,
        classId: data[0].classId._id,
        academicSession: data[0].sessionId,
      })

      return { data, paymentData }
    } catch (error) {
      throw error
    }
  },
  getSectionsByClassService: async ({ schoolId, classId }) => {
    try {
      const schoolObjId = new mongoose.Types.ObjectId(schoolId)
      const classObjId = new mongoose.Types.ObjectId(classId)

      // =========================
      // ✅ CHECK CLASS EXISTS
      // =========================
      const classData = await Class.findOne({
        _id: classObjId,
        schoolId: schoolObjId,
      }).select('_id name')

      if (!classData) {
        return {
          success: false,
          message: 'Class not found',
          data: [],
        }
      }

      // =========================
      // ✅ FETCH SECTIONS
      // =========================
      const sections = await Section.find({
        schoolId: schoolObjId,
        classId: classObjId,
      })
        .select('_id name classId studentCount')
        .sort({ name: 1 }) // A, B, C, D order
        .lean()

      // =========================
      // ✅ RESPONSE FORMAT
      // =========================
      const formatted = sections.map((sec) => ({
        _id: sec._id,
        name: sec.name,
        studentCount: sec.studentCount,
      }))

      return {
        success: true,
        message: 'Sections fetched successfully',
        data: {
          class: {
            _id: classData._id,
            name: classData.name,
          },
          sections: formatted,
        },
      }
    } catch (error) {
      console.error('❌ getSectionsByClassService Error:', error)

      return {
        success: false,
        message: 'Failed to fetch sections',
        data: { error: error.message },
      }
    }
  },
}

module.exports = adminClassService
