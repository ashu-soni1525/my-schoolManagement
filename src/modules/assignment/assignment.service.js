const Assignment = require('./assignment.model.js')
const Subject = require('../class/subject.model.js')
const Class = require('../class/class.model.js')
const User = require('../user/user.model.js')
const Section = require('../class/section.model.js')
const Staff = require('../staff/staff.model.js')
const Timetable = require('../timetable/timetable.model.js')
const { uploadToCloudinary } = require('../../utils/cloudinary/upload.js')
const { default: mongoose } = require('mongoose')
const Submission = require('../assignment/submission.model.js')
const Enrollment = require('../student/enrollment.model.js')
const studentDetailsModel = require('../student/studentDetails.model.js')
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
      // =========================
      // 1️⃣ VALIDATIONS
      // =========================
      if (!teacherId) return { success: false, message: 'Teacher id is required' }
      if (!schoolId) return { success: false, message: 'School id is required' }
      if (!classId) return { success: false, message: 'Class id is required' }
      if (!sectionId) return { success: false, message: 'Section id is required' }
      if (!subjectId) return { success: false, message: 'Subject id is required' }
      if (!title) return { success: false, message: 'Title is required' }
      if (!dueDate) return { success: false, message: 'Due date is required' }
      if (!file) return { success: false, message: 'Assignment file is required' }

      // =========================
      // 2️⃣ USER (Teacher)
      // =========================
      const user = await User.findById(teacherId)
      if (!user) {
        return { success: false, message: 'Teacher not found' }
      }

      // =========================
      // 3️⃣ CLASS
      // =========================
      const classExists = await Class.findOne({ _id: classId, schoolId })
      if (!classExists) {
        return { success: false, message: 'Class not found' }
      }
      const academicSessionId = classExists.academicSessionId

      // =========================
      // 4️⃣ SUBJECT BELONGS TO CLASS
      // =========================
      const subjectInClass = classExists.subjects.some(
        (id) => id.toString() === subjectId.toString()
      )

      if (!subjectInClass) {
        return { success: false, message: 'Subject not in class' }
      }

      // =========================
      // 5️⃣ SECTION
      // =========================
      const sectionExists = await Section.findOne({ _id: sectionId, classId })
      if (!sectionExists) {
        return { success: false, message: 'Section not found' }
      }

      // =========================
      // 6️⃣ SUBJECT EXISTS
      // =========================
      const subjectExists = await Subject.findById(subjectId)
      if (!subjectExists) {
        return { success: false, message: 'Subject not' }
      }
      const staff = await Staff.findOne({
        user_id: teacherId,
        school_id: schoolId,
        is_deleted: false,
        status: 'active',
      })

      if (!staff) {
        return { success: false, message: 'Teacher staff record not found' }
      }

      const teachesSubject = (staff.subjects || []).some(
        (sub) => sub.toString() === subjectId.toString()
      )

      if (!teachesSubject) {
        return {
          success: false,
          message: 'You are not assigned to this subject',
        }
      }

      // =========================
      // 8️⃣ TIMETABLE VALIDATION (MAIN LOGIC)
      // =========================
      const timetableExists = await Timetable.findOne({
        schoolId,
        classId,
        sectionId,
        academicSessionId,
        entries: {
          $elemMatch: {
            teacherId: teacherId,
            subjectId: subjectId,
          },
        },
      })

      if (!timetableExists) {
        return {
          success: false,
          message: 'You are not assigned to this class/section/subject',
        }
      }
      // =========================
      // 7️⃣ DUPLICATE CHECK
      // =========================
      const duplicate = await Assignment.findOne({
        title: { $regex: new RegExp(`^${title}$`, 'i') },
        uploadedBy: teacherId,
        classId,
        sectionId,
      })

      if (duplicate) {
        return { success: false, message: 'Assignment already exist' }
      }

      // =========================
      // 8️⃣ CLOUDINARY UPLOAD
      // =========================
      const cloudFile = await uploadToCloudinary(file.path, 'assignments')

      // =========================
      // 9️⃣ SAVE ASSIGNMENT
      // =========================
      const assignment = new Assignment({
        schoolId,
        classId,
        sectionId,
        subjectId,
        academicSessionId,
        uploadedBy: teacherId,
        title,

        description,
        dueDate,
        fileUrl: cloudFile,
      })

      const saved = await assignment.save()

      return {
        success: true,
        message: 'Assignment uploaded successfully',
        data: saved,
      }
    } catch (error) {
      console.log(error)
      return {
        success: false,
        message: 'Assigment upload failed',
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
      if (!teacherId) return { success: false, message: 'Teacher id is required' }
      if (!schoolId) return { success: false, message: 'School id is required' }

      const matchQuery = {
        schoolId: new mongoose.Types.ObjectId(schoolId),
        uploadedBy: new mongoose.Types.ObjectId(teacherId),
      }

      if (academicSessionId) {
        matchQuery.academicSessionId = new mongoose.Types.ObjectId(academicSessionId)
      }

      if (classId) {
        matchQuery.classId = new mongoose.Types.ObjectId(classId)
      }

      if (sectionId) {
        matchQuery.sectionId = new mongoose.Types.ObjectId(sectionId)
      }

      if (subjectId) {
        matchQuery.subjectId = new mongoose.Types.ObjectId(subjectId)
      }

      if (keyword) {
        const regex = new RegExp(keyword, 'i')
        matchQuery.$or = [{ title: regex }, { description: regex }]
      }

      const skip = (page - 1) * limit

      // =========================
      // AGGREGATION
      // =========================
      const assignments = await Assignment.aggregate([
        { $match: matchQuery },

        // CLASS JOIN
        {
          $lookup: {
            from: 'classes',
            localField: 'classId',
            foreignField: '_id',
            as: 'classData',
          },
        },
        { $unwind: { path: '$classData', preserveNullAndEmptyArrays: true } },

        // SECTION JOIN
        {
          $lookup: {
            from: 'sections',
            localField: 'sectionId',
            foreignField: '_id',
            as: 'sectionData',
          },
        },
        { $unwind: { path: '$sectionData', preserveNullAndEmptyArrays: true } },

        // SUBJECT JOIN
        {
          $lookup: {
            from: 'subjects',
            localField: 'subjectId',
            foreignField: '_id',
            as: 'subjectData',
          },
        },
        { $unwind: { path: '$subjectData', preserveNullAndEmptyArrays: true } },

        // SORT + PAGINATION
        { $sort: { createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },

        // FINAL FORMAT
        {
          $project: {
            fileUrl: 1,
            title: 1,
            description: 1,
            dueDate: 1,
            status: 1,
            createdAt: 1,

            // CLASS
            class: {
              _id: '$classData._id',
              name: '$classData.name',
            },

            // SECTION
            section: {
              _id: '$sectionData._id',
              name: '$sectionData.name',
            },

            // SUBJECT
            subject: {
              _id: '$subjectData._id',
              name: '$subjectData.name',
            },
          },
        },
      ])

      const totalDocs = await Assignment.countDocuments(matchQuery)

      return {
        success: true,
        message: 'Assignments fetched successfully',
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
      return { success: false, message: 'Failed to get assignments', data: {} }
    }
  },
  deleteAssignment: async (teacherId, schoolId, assignmentId) => {
    try {
      if (!assignmentId) return { success: false, message: 'Assignment id is required' }

      const assignment = await Assignment.findOne({
        _id: assignmentId,
        uploadedBy: teacherId,
        schoolId,
      })

      if (!assignment) return { success: false, message: 'Assignment not found' }

      await Assignment.deleteOne({ _id: assignmentId })

      return { success: true, message: 'Assignment deleted successfully', data: assignment }
    } catch (error) {
      console.log(error)
      return { success: false, message: 'Delete Assignement failed', data: {} }
    }
  },

  // updateAssignment: async (
  //   teacherId,
  //   schoolId,
  //   assignmentId,
  //   classId,
  //   sectionId,
  //   subjectId,
  //   title,
  //   description,
  //   dueDate,
  //   file
  // ) => {
  //   try {
  //     if (!assignmentId) {
  //       return { success: false, message: 'Assignment id is required' }
  //     }

  //     const assignment = await Assignment.findOne({
  //       _id: assignmentId,
  //       uploadedBy: teacherId,
  //       schoolId,
  //     })

  //     if (!assignment) {
  //       return { success: false, message: '' }
  //     }

  //     // =========================
  //     // SUBJECT BELONGS TO CLASS (FIXED)
  //     // =========================
  //     if (subjectId) {
  //       const effectiveClassId = classId || assignment.classId

  //       const classExists = await Class.findOne({
  //         _id: effectiveClassId,
  //         schoolId,
  //       })

  //       if (!classExists) {
  //         return { success: false, message: 'Class not found' }
  //       }

  //       const subjectInClass = classExists.subjects.some(
  //         (id) => id.toString() === subjectId.toString()
  //       )

  //       if (!subjectInClass) {
  //         return { success: false, message: 'Subject not in class' }
  //       }
  //     }

  //     // =========================
  //     // UPDATE FIELDS
  //     // =========================
  //     if (classId) assignment.classId = classId
  //     if (sectionId) assignment.sectionId = sectionId
  //     if (subjectId) assignment.subjectId = subjectId
  //     if (title) assignment.title = title
  //     if (description) assignment.description = description
  //     if (dueDate) assignment.dueDate = dueDate

  //     // =========================
  //     // FILE UPDATE
  //     // =========================
  //     if (file) {
  //       const cloudFile = await uploadToCloudinary(file.path, 'assignments')
  //       assignment.fileUrl = cloudFile
  //     }

  //     const updated = await assignment.save()

  //     return {
  //       success: true,
  //       message: 'Assignment updated successfully',
  //       data: updated,
  //     }
  //   } catch (error) {
  //     console.log(error)
  //     return {
  //       success: false,
  //       message: 'Failed to update assignment',
  //       data: {},
  //     }
  //   }
  // },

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
      if (!assignmentId) {
        return { success: false, message: 'Assignment id is required' }
      }

      // =========================
      // 🔍 FIND ASSIGNMENT
      // =========================
      const assignment = await Assignment.findOne({
        _id: assignmentId,
        uploadedBy: teacherId,
        schoolId,
      })

      if (!assignment) {
        return { success: false, message: 'Assignment not found' }
      }

      // =========================
      // 🎯 EFFECTIVE VALUES (IMPORTANT)
      // =========================
      const effectiveClassId = classId || assignment.classId
      const effectiveSectionId = sectionId || assignment.sectionId
      const effectiveSubjectId = subjectId || assignment.subjectId

      // =========================
      // 🔥 VALIDATE FROM TIMETABLE (MAIN LOGIC)
      // =========================
      const timetable = await Timetable.findOne({
        schoolId,
        classId: effectiveClassId,
        sectionId: effectiveSectionId,
        'entries.teacherId': teacherId,
        'entries.subjectId': effectiveSubjectId,
      })

      if (!timetable) {
        return {
          success: false,
          message: 'You are not assigned to this class/section/subject',
        }
      }

      // =========================
      // ✅ SUBJECT BELONGS TO CLASS (KEEPED YOUR LOGIC)
      // =========================
      if (subjectId) {
        const classExists = await Class.findOne({
          _id: effectiveClassId,
          schoolId,
        })

        if (!classExists) {
          return { success: false, message: 'Class not found' }
        }

        const subjectInClass = classExists.subjects.some(
          (id) => id.toString() === subjectId.toString()
        )

        if (!subjectInClass) {
          return { success: false, message: 'Subject not in class' }
        }
      }

      // =========================
      // ✏️ UPDATE FIELDS
      // =========================
      if (classId) assignment.classId = classId
      if (sectionId) assignment.sectionId = sectionId
      if (subjectId) assignment.subjectId = subjectId
      if (title) assignment.title = title
      if (description) assignment.description = description
      if (dueDate) assignment.dueDate = dueDate

      // =========================
      // 📁 FILE UPDATE
      // =========================
      if (file) {
        const cloudFile = await uploadToCloudinary(file.path, 'assignments')
        assignment.fileUrl = cloudFile
      }

      // =========================
      // 💾 SAVE
      // =========================
      const updated = await assignment.save()

      return {
        success: true,
        message: 'Assignment updated successfully',
        data: updated,
      }
    } catch (error) {
      console.log(error)
      return {
        success: false,
        message: 'Failed to update assignment',
        data: {},
      }
    }
  },
  getTeacherSubmissions: async ({
    teacherId,
    schoolId,
    assignmentId,
    classId,
    sectionId,
    submissionId,
  }) => {
    try {
      // =========================
      // OBJECT ID CONVERSION
      // =========================
      const teacherObjId = new mongoose.Types.ObjectId(teacherId)
      const schoolObjId = new mongoose.Types.ObjectId(schoolId)

      // =========================
      // STEP 1: Assignment filter
      // =========================
      const assignmentFilter = {
        schoolId: schoolObjId,
        uploadedBy: teacherObjId,
      }

      if (assignmentId) {
        assignmentFilter._id = new mongoose.Types.ObjectId(assignmentId)
      }

      if (classId) {
        assignmentFilter.classId = new mongoose.Types.ObjectId(classId)
      }

      if (sectionId) {
        assignmentFilter.sectionId = new mongoose.Types.ObjectId(sectionId)
      }

      // =========================
      // STEP 2: Get assignments
      // =========================
      const assignments = await Assignment.find(assignmentFilter).select('_id')

      const assignmentIds = assignments.map((a) => a._id)

      if (!assignmentIds.length) {
        return {
          success: true,
          message: 'No assignments found',
          data: [],
        }
      }

      // =========================
      // STEP 3: Submission filter
      // =========================
      const submissionFilter = {
        assignmentId: { $in: assignmentIds },
        schoolId: schoolObjId,
      }

      if (classId) {
        submissionFilter.classId = new mongoose.Types.ObjectId(classId)
      }

      if (sectionId) {
        submissionFilter.sectionId = new mongoose.Types.ObjectId(sectionId)
      }

      // ✅ NEW: filter by submissionId
      if (submissionId) {
        submissionFilter._id = new mongoose.Types.ObjectId(submissionId)
      }

      // =========================
      // STEP 4: FETCH SUBMISSIONS
      // =========================
      const submissions = await Submission.find(submissionFilter)
        .populate({
          path: 'studentId',
          select: 'name email',
        })
        .populate({
          path: 'assignmentId',
          select: 'title dueDate',
        })
        .sort({ createdAt: -1 })
        .lean()

      if (!submissions.length) {
        return {
          success: true,
          message: 'No submissions found',
          data: [],
        }
      }

      // =========================
      // STEP 5: FETCH StudentDetails
      // =========================
      const userIds = submissions.map((s) => s.studentId?._id).filter(Boolean)

      const studentDetails = await studentDetailsModel
        .find({
          userId: { $in: userIds },
        })
        .lean()

      const studentMap = {}
      studentDetails.forEach((sd) => {
        studentMap[sd.userId.toString()] = sd
      })

      // =========================
      // STEP 6: MERGE DATA
      // =========================
      const finalData = submissions.map((s) => {
        const sd = s.studentId ? studentMap[s.studentId._id.toString()] : null

        return {
          ...s,
          studentDetails: sd
            ? {
                name: `${sd.firstName} ${sd.lastName}`,
                rollNumber: sd.admissionNumber,
                gender: sd.gender,
              }
            : null,
        }
      })

      return {
        success: true,
        message: 'Teacher submissions fetched successfully',
        data: finalData,
      }
    } catch (error) {
      console.error('❌ getTeacherSubmissions Error:', error)

      return {
        success: false,
        message: 'Failed to fetch submissions',
        data: { error: error.message },
      }
    }
  },
  giveSubmissionFeedback: async ({ teacherId, schoolId, submissionId, feedback }) => {
    try {
      const teacherObjId = new mongoose.Types.ObjectId(teacherId)
      const schoolObjId = new mongoose.Types.ObjectId(schoolId)
      const submissionObjId = new mongoose.Types.ObjectId(submissionId)

      // =========================
      // STEP 1: FIND SUBMISSION
      // =========================
      const submission = await Submission.findOne({
        _id: submissionObjId,
        schoolId: schoolObjId,
      })

      if (!submission) {
        return { success: false, message: 'Submission not found' }
      }

      // =========================
      // STEP 2: VERIFY TEACHER (VERY IMPORTANT 🔥)
      // =========================
      const assignment = await Assignment.findOne({
        _id: submission.assignmentId,
        uploadedBy: teacherObjId,
        schoolId: schoolObjId,
      })
      console.log('Assignment found for feedback:', assignment)
      if (!assignment) {
        return {
          success: false,
          message: 'You are not allowed to review this submission',
        }
      }

      // =========================
      // STEP 3: UPDATE FEEDBACK
      // =========================
      submission.feedback = feedback
      submission.reviewStatus = 'Checked'
      submission.reviewedAt = new Date()

      await submission.save()

      // =========================
      // RESPONSE
      // =========================
      return {
        success: true,
        message: 'Feedback submitted successfully',
        data: submission,
      }
    } catch (error) {
      console.error('❌ Feedback Error:', error)

      return {
        success: false,
        message: 'Failed to submit feedback',
        data: { error: error.message },
      }
    }
  },

  getSubmissionReportService: async ({ schoolId, teacherId, assignmentId, classId, sectionId }) => {
    try {
      // ✅ 1. Assignment Filter
      const assignmentFilter = { schoolId }

      if (assignmentId) assignmentFilter._id = assignmentId
      if (classId) assignmentFilter.classId = classId
      if (sectionId) assignmentFilter.sectionId = sectionId

      // ✅ Only required fields populated
      const assignments = await Assignment.find(assignmentFilter)
        .populate({ path: 'classId', select: '_id name' })
        .populate({ path: 'sectionId', select: '_id name' })
        .populate({ path: 'subjectId', select: '_id name' })
        .lean()

      if (!assignments.length) {
        return {
          success: true,
          message: 'NO_ASSIGNMENTS_FOUND',
          data: [],
        }
      }

      let finalData = []

      // ✅ 2. Loop each assignment
      for (const assignment of assignments) {
        // ✅ 3. Get students from enrollment
        const enrollments = await Enrollment.find({
          schoolId,
          classId: assignment.classId._id,
          sectionId: assignment.sectionId._id,
          result: 'active',
        }).lean()

        const studentIds = enrollments.map((e) => e.studentId)

        // ✅ 4. Get submissions
        const submissions = await Submission.find({
          schoolId,
          assignmentId: assignment._id,
        }).lean()

        // ✅ Fast lookup map
        const submissionMap = new Map()
        submissions.forEach((sub) => {
          submissionMap.set(sub.studentId.toString(), sub)
        })

        // ✅ 5. Get student basic data only
        const students = await User.find({
          _id: { $in: studentIds },
        })
          .select('_id name')
          .lean()

        // ✅ 6. Merge
        for (const student of students) {
          const submission = submissionMap.get(student._id.toString())

          finalData.push({
            student: {
              _id: student._id,
              name: student.name,
            },

            assignment: {
              _id: assignment._id,
              title: assignment.title,
              dueDate: assignment.dueDate,

              // ✅ CLEAN STRUCTURE (ONLY REQUIRED DATA)
              class: assignment.classId
                ? {
                    _id: assignment.classId._id,
                    name: assignment.classId.name,
                  }
                : null,

              section: assignment.sectionId
                ? {
                    _id: assignment.sectionId._id,
                    name: assignment.sectionId.name,
                  }
                : null,

              subject: assignment.subjectId
                ? {
                    _id: assignment.subjectId._id,
                    name: assignment.subjectId.name,
                  }
                : null,
            },

            submission: submission
              ? {
                  _id: submission._id,
                  status: submission.status,
                  reviewStatus: submission.reviewStatus,
                  submittedAt: submission.submittedAt,
                  feedback: submission.feedback || null,
                  files: submission.files || [],
                }
              : {
                  _id: null,
                  status: 'Pending',
                  reviewStatus: 'Pending',
                  submittedAt: null,
                  feedback: null,
                  files: [],
                },
          })
        }
      }

      return {
        success: true,
        message: 'SUBMISSION_REPORT_FETCHED',
        data: finalData,
      }
    } catch (error) {
      return {
        success: false,
        message: 'FAILED_TO_FETCH_REPORT',
        data: { error: error.message },
      }
    }
  },
}
