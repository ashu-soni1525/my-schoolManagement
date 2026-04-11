const mongoose = require('mongoose')
const bcrypt = require('bcrypt')
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
// const { sendEmail } = require('../../utils/email') // assume you have this
const { AppError } = require('../../utils/AppError')
const User = require('../user/user.model')
const StudentDetails = require('./studentDetails.model')
const Parent = require('../parent/parent.model')
const Enrollment = require('./enrollment.model')
const Class = require('../class/class.model')
const Submission = require('../assignment/submission.model.js')
const Assignment = require('../assignment/assignment.model.js')
const { uploadToCloudinary } = require('../../utils/cloudinary/upload.js')
const Section = require('../class/section.model')
const AcademicSession = require('../academic_session/academic_session.model')
const {
  parentWelcomeTemplate,
  studentWelcomeTemplate,
} = require('../../utils/emailTemplates/StudentEnrollmentTemplate')
const schoolModel = require('../super-admin/school.model')
const { sendMail } = require('../../utils/mailer')
const roleModel = require('../user/role.model')
const { canAccessStudentProfile } = require('../../acf/student')
const Documents = require('../commonDocumentModel/commonDocumentModel')
const { ExamSubject } = require('../exam/exam.model')
const Attendance = require('../attendance/attendance.model')
const ExamResult = require('../exam/result.model')
const {
  EXAM_STATUS,
  PUBLIC_TIMETABLE_STATUSES,
  normalizeExamStatus,
} = require('../exam/examStatus.helper')

// Helper: generate random password
const generateRandomPassword = () => crypto.randomBytes(6).toString('hex')

// Helper: generate unique admission number
const generateAdmissionNumber = async (schoolId, prefix = 'STU', session = null) => {
  const year = new Date().getFullYear()
  const query = { schoolId, admissionNumber: { $regex: `^${prefix}-${year}-` } }
  const options = session ? { session } : {}
  const lastStudent = await StudentDetails.findOne(query, null, options)
    .sort({ admissionNumber: -1 })
    .lean()

  let nextNumber = 1
  if (lastStudent) {
    const parts = lastStudent.admissionNumber.split('-')
    const lastNum = parseInt(parts[2], 10)
    if (!isNaN(lastNum)) nextNumber = lastNum + 1
  }
  const padded = String(nextNumber).padStart(4, '0')
  return `${prefix}-${year}-${padded}`
}

const monthLabels = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

const resolveActiveEnrollment = async ({
  schoolObjectId,
  userObjectId,
  studentDetailId,
  sessionId,
}) => {
  const match = {
    schoolId: schoolObjectId,
    result: 'active',
    studentId: { $in: [studentDetailId, userObjectId] },
  }

  if (sessionId) {
    match.sessionId = sessionId
  }

  const rows = await Enrollment.aggregate([
    { $match: match },
    { $sort: { createdAt: -1 } },
    { $limit: 1 },
    {
      $lookup: {
        from: 'classes',
        localField: 'classId',
        foreignField: '_id',
        as: 'classDoc',
      },
    },
    {
      $lookup: {
        from: 'sections',
        localField: 'sectionId',
        foreignField: '_id',
        as: 'sectionDoc',
      },
    },
    {
      $project: {
        _id: 1,
        studentId: 1,
        classId: 1,
        sectionId: 1,
        rollNumber: 1,
        className: { $arrayElemAt: ['$classDoc.name', 0] },
        sectionName: { $arrayElemAt: ['$sectionDoc.name', 0] },
      },
    },
  ])

  return rows[0] || null
}

module.exports = {
  enrollStudent: async (data, schoolId, adminId) => {
    const session = await mongoose.startSession()

    const result = await session.withTransaction(async (session) => {
      const {
        // Student fields
        firstName,
        lastName,
        dob,
        gender,
        email: studentEmail,
        phone: studentPhone,
        studentRoleId,
        address,
        previousSchool,
        admissionNumber,
        // Parent fields
        parentEmail,
        parentPhone,
        parentRoleId,
        fatherName,
        motherName,
        guardianName,
        relation = 'guardian',
        parentAddress,
        parentOccupation,
        // Enrollment fields
        classId,
        sectionId,
        sessionId: academicSessionId,
        rollNumber,
      } = data

      // ─── Validate mandatory fields ─────────────────
      if (
        !firstName ||
        !lastName ||
        !dob ||
        !gender ||
        !studentEmail ||
        !studentPhone ||
        !studentRoleId
      ) {
        throw new AppError(400, 'Missing required student information')
      }
      if (!parentEmail || !parentPhone || !parentRoleId) {
        throw new AppError(400, 'Parent email, phone and roleId are required')
      }
      if (!classId || !sectionId || !academicSessionId) {
        throw new AppError(400, 'Class, section, and session are required')
      }

      // ─── Fetch related documents (within transaction) ─────────
      const [targetSchool, targetClass, targetSection, targetSession, studentRole, parentRole] =
        await Promise.all([
          schoolModel.findById(schoolId).session(session),
          Class.findOne({ _id: classId, schoolId }).session(session),
          Section.findOne({ _id: sectionId, schoolId }).session(session),
          AcademicSession.findOne({ _id: academicSessionId, schoolId }).session(session),
          roleModel.findOne({ _id: studentRoleId }).session(session),
          roleModel.findOne({ _id: parentRoleId }).session(session),
        ])
      if (!targetSchool) throw new AppError(404, 'School not found')
      if (!targetClass) throw new AppError(404, 'Class not found')
      if (!targetSection) throw new AppError(404, 'Section not found')
      if (!targetSession) throw new AppError(404, 'Academic session not found')
      if (!studentRole) throw new AppError(404, 'Student role not found')
      if (!parentRole) throw new AppError(404, 'Parent role not found')

      if (targetSection.classId.toString() !== classId) {
        throw new AppError(422, 'Section does not belong to the selected class')
      }

      // ─── Helper: check user uniqueness (within session) ───────
      const checkUserUniqueness = async (email, phone) => {
        const existingByEmail = await User.findOne({ email }).session(session)
        if (existingByEmail) throw new AppError(409, `User with email ${email} already exists.`)
        const existingByPhone = await User.findOne({ phone }).session(session)
        if (existingByPhone) throw new AppError(409, `User with phone ${phone} already exists.`)
      }

      // ─── Create Student User ───────────────────────────────────
      await checkUserUniqueness(studentEmail, studentPhone)
      const studentPassword = generateRandomPassword()
      const studentUser = await User.create(
        [
          {
            school_id: schoolId,
            roleId: studentRoleId,
            email: studentEmail,
            phone: studentPhone,
            name: `${firstName} ${lastName}`,
            password: studentPassword,
            status: 'active',
          },
        ],
        { session }
      )
      const studentUserDoc = studentUser[0]

      // ─── Generate or validate admission number ─────────────────
      let finalAdmissionNumber = admissionNumber
      if (!finalAdmissionNumber) {
        finalAdmissionNumber = await generateAdmissionNumber(schoolId, 'STU', session)
      } else {
        const existing = await StudentDetails.findOne({
          schoolId,
          admissionNumber: finalAdmissionNumber,
        }).session(session)
        if (existing) throw new AppError(409, 'Admission number already exists for this school')
      }

      // ─── Create StudentDetails ─────────────────────────────────
      const studentDetails = await StudentDetails.create(
        [
          {
            userId: studentUserDoc._id,
            schoolId,
            admissionNumber: finalAdmissionNumber,
            admissionSessionId: academicSessionId,
            firstName,
            lastName,
            dob,
            gender,
            address,
            previousSchool,
            isActive: true,
            isPortalAccessible: true,
          },
        ],
        { session }
      )
      const studentDetailsDoc = studentDetails[0]

      // ─── Handle Parent (User + Parent profile) ─────────────────
      let parentUser = await User.findOne({ email: parentEmail }).session(session)
      let parentProfile
      let parentPassword = null

      if (!parentUser) {
        await checkUserUniqueness(parentEmail, parentPhone)
        parentPassword = generateRandomPassword()
        const createdParentUser = await User.create(
          [
            {
              school_id: schoolId,
              roleId: parentRoleId,
              email: parentEmail,
              phone: parentPhone,
              name: guardianName || fatherName || 'Parent',
              password: parentPassword,
              status: 'active',
            },
          ],
          { session }
        )
        parentUser = createdParentUser[0]
      } else {
        if (parentUser.roleId.toString() !== parentRoleId) {
          throw new AppError(409, 'User with this email exists but not as a parent')
        }
        if (parentUser.phone !== parentPhone) {
          throw new AppError(409, 'A user with this email exists with a different phone number.')
        }
      }

      // Find or create Parent profile
      parentProfile = await Parent.findOne({ userId: parentUser._id, schoolId }).session(session)
      if (!parentProfile) {
        const createdParentProfile = await Parent.create(
          [
            {
              userId: parentUser._id,
              schoolId,
              fatherName,
              motherName,
              guardianName,
              email: parentEmail,
              phone: parentPhone,
              occupation: parentOccupation,
              address: parentAddress,
              children: [],
              isActive: true,
            },
          ],
          { session }
        )
        parentProfile = createdParentProfile[0]
      }

      // Link student to parent's children array
      const alreadyLinked = parentProfile.children.some(
        (c) => c.studentId.toString() === studentUserDoc._id.toString()
      )
      if (!alreadyLinked) {
        parentProfile.children.push({
          studentId: studentUserDoc._id,
          relation,
          isPrimary: parentProfile.children.length === 0,
          linkedAt: new Date(),
        })
        await parentProfile.save({ session })
      }

      // ─── Create Enrollment ─────────────────────────────────────
      const enrollment = await Enrollment.create(
        [
          {
            schoolId,
            studentId: studentUserDoc._id,
            classId,
            sessionId: academicSessionId,
            sectionId,
            rollNumber: rollNumber || '',
            result: 'active',
            enrolledBy: adminId,
            enrolledAt: new Date(),
          },
        ],
        { session }
      )
      const enrollmentDoc = enrollment[0]

      // Return data needed outside transaction
      return {
        student: studentDetailsDoc,
        parent: parentProfile,
        enrollment: enrollmentDoc,
        targetSchool,
        studentPassword,
        parentPassword,
        studentEmail,
        parentEmail,
        firstName,
        lastName,
        guardianName,
        fatherName,
      }
    })

    // After transaction commits, send emails (outside transaction)
    const {
      student,
      parent,
      enrollment,
      targetSchool,
      studentPassword,
      parentPassword,
      studentEmail,
      parentEmail,
      firstName,
      lastName,
      guardianName,
      fatherName,
    } = result

    // Send student email
    const studentHtml = studentWelcomeTemplate(
      `${firstName} ${lastName}`,
      targetSchool.name,
      studentEmail,
      studentPassword
    )
    const studentEmailPromise = sendMail({
      to: studentEmail,
      subject: 'Student Enrollment',
      html: studentHtml,
    }).catch((err) => console.error('Student email failed:', err))

    let parentEmailPromise = null
    if (parentPassword) {
      const parentName = guardianName || fatherName || 'Parent'
      const parentHtml = parentWelcomeTemplate(
        parentName,
        `${firstName} ${lastName}`,
        targetSchool.name,
        parentEmail,
        parentPassword
      )
      parentEmailPromise = sendMail({
        to: parentEmail,
        subject: 'Parent Account Created',
        html: parentHtml,
      }).catch((err) => console.error('Parent email failed:', err))
    }

    Promise.all([studentEmailPromise, parentEmailPromise].filter(Boolean)).catch(() => {})

    console.log('Student password:', studentPassword)
    if (parentPassword) console.log('Parent password:', parentPassword)

    return {
      student,
      parent,
      enrollment,
    }
  },

  getAllStudents: async (schoolId, query, requestingUser) => {
    let { page = 1, limit = 10, search = '', status, classId, sectionId, sessionId } = query
    const skip = (page - 1) * limit

    // Build filter for StudentDetails
    const studentFilter = { schoolId }
    if (status === 'active') studentFilter.isActive = true
    else if (status === 'inactive') studentFilter.isActive = false

    if (search && search.trim()) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      studentFilter.$or = [
        { firstName: { $regex: escapedSearch, $options: 'i' } },
        { lastName: { $regex: escapedSearch, $options: 'i' } },
        { admissionNumber: { $regex: escapedSearch, $options: 'i' } },
      ]
    }

    // Fetch all matching StudentDetails (no pagination yet)
    let studentDetails = await StudentDetails.find(studentFilter)
      .select('_id userId firstName lastName admissionNumber isActive')
      .lean()

    if (studentDetails.length === 0) {
      return { students: [], pagination: { total: 0, page, limit, totalPages: 0 } }
    }

    // If class/section/session filters are provided, fetch enrollments
    let enrolledUserIds = new Set()
    let enrollments = []
    if (classId || sectionId || sessionId) {
      const enrollmentFilter = { schoolId, result: 'active' }
      if (classId) enrollmentFilter.classId = new mongoose.Types.ObjectId(classId)
      if (sectionId) enrollmentFilter.sectionId = new mongoose.Types.ObjectId(sectionId)
      if (sessionId) enrollmentFilter.sessionId = new mongoose.Types.ObjectId(sessionId)

      enrollments = await Enrollment.find(enrollmentFilter)
        .select('studentId classId sectionId sessionId')
        .lean()
      enrolledUserIds = new Set(enrollments.map((e) => e.studentId.toString()))

      // Keep only StudentDetails whose userId is in enrolledUserIds
      studentDetails = studentDetails.filter((sd) => enrolledUserIds.has(sd.userId.toString()))
    }

    // Paginate
    const total = studentDetails.length
    const paginatedDetails = studentDetails.slice(skip, skip + Number(limit))
    const userIds = paginatedDetails.map((sd) => sd.userId)

    // Fetch related data (users, classes, sections, sessions, parents)
    const [users, classMap, sectionMap, sessionMap, parentMap] = await Promise.all([
      User.find({ _id: { $in: userIds } })
        .select('name email status')
        .lean(),
      Class.find({ schoolId }).select('_id name').lean(),
      Section.find({ schoolId }).select('_id name').lean(),
      AcademicSession.find({ schoolId }).select('_id academicSession').lean(),
      Parent.find({ schoolId, 'children.studentId': { $in: userIds } })
        .select('children fatherName motherName guardianName')
        .lean(),
    ])

    const userMap = new Map(users.map((u) => [u._id.toString(), u]))
    const classMapObj = new Map(classMap.map((c) => [c._id.toString(), c.name]))
    const sectionMapObj = new Map(sectionMap.map((s) => [s._id.toString(), s.name]))
    const sessionMapObj = new Map(sessionMap.map((s) => [s._id.toString(), s.academicSession]))

    // Map parent data by student userId
    const parentMapObj = new Map()
    for (const parent of parentMap) {
      for (const child of parent.children) {
        const studentUserId = child.studentId.toString()
        if (!parentMapObj.has(studentUserId)) {
          parentMapObj.set(studentUserId, {
            fatherName: parent.fatherName,
            motherName: parent.motherName,
            guardianName: parent.guardianName,
          })
        }
      }
    }

    // Map enrollment by student userId (for quick lookup)
    const enrollmentMap = new Map()
    for (const enrollment of enrollments) {
      const studentUserId = enrollment.studentId.toString()
      if (!enrollmentMap.has(studentUserId)) {
        enrollmentMap.set(studentUserId, enrollment)
      }
    }

    const students = paginatedDetails.map((detail) => {
      const userId = detail.userId.toString()
      const enrollment = enrollmentMap.get(userId)
      const parents = parentMapObj.get(userId) || {}
      return {
        _id: detail._id,
        admissionNumber: detail.admissionNumber,
        firstName: detail.firstName,
        lastName: detail.lastName,
        fullName: `${detail.firstName} ${detail.lastName}`,
        isActive: detail.isActive,
        user: userMap.get(userId) || null,
        currentClass: enrollment ? classMapObj.get(enrollment.classId.toString()) : null,
        currentSection: enrollment ? sectionMapObj.get(enrollment.sectionId.toString()) : null,
        currentSession: enrollment ? sessionMapObj.get(enrollment.sessionId.toString()) : null,
        enrollmentId: enrollment ? enrollment._id : null,
        fatherName: parents.fatherName,
        motherName: parents.motherName,
        guardianName: parents.guardianName,
      }
    })

    return {
      students,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / limit),
      },
    }
  },

  getStudentById: async (studentId, schoolId, requestingUser) => {
    const studentDetail = await StudentDetails.findOne({ userId: studentId, schoolId }).lean()
    if (!studentDetail) throw new AppError(404, 'Student not found')

    const user = await User.findById(studentDetail.userId)
      .select('-password -accessToken -refreshToken')
      .lean()

    const documents = await Documents.find({ user_id: studentId })
      .select('documents roleId school_id reference_type')
      .lean()

    user.documents = documents[0]
    if (!user) throw new AppError(404, 'User account not found for this student')

    const enrollment = await Enrollment.findOne({
      studentId: studentDetail.userId,
      schoolId,
      result: 'active',
    })
      .populate('classId sectionId sessionId')
      .lean()

    const parent = await Parent.findOne({
      schoolId,
      'children.studentId': studentDetail.userId,
    }).lean()

    const parentData = parent
      ? {
          fatherName: parent.fatherName,
          motherName: parent.motherName,
          guardianName: parent.guardianName,
          email: parent.email,
          phone: parent.phone,
          occupation: parent.occupation,
          address: parent.address,
          relation: parent.children.find(
            (c) => c.studentId.toString() === studentDetail.userId.toString()
          )?.relation,
          isPrimary: parent.children.find(
            (c) => c.studentId.toString() === studentDetail.userId.toString()
          )?.isPrimary,
        }
      : null

    return {
      student: {
        ...studentDetail,
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          status: user.status,
        },
        documents: user.documents,
        currentEnrollment: enrollment
          ? {
              _id: enrollment._id,
              class: enrollment.classId,
              section: enrollment.sectionId,
              session: enrollment.sessionId,
              rollNumber: enrollment.rollNumber,
            }
          : null,
        parents: parentData,
      },
    }
  },

  getStudentProfile: async (studentId, userDetail) => {
    const studentDetails = await StudentDetails.findOne({ userId: studentId })
      .populate('schoolId', 'name')
      .populate('admissionSessionId', 'academicSession')
      .lean()

    if (!studentDetails) {
      throw new AppError(404, 'Student profile not found')
    }

    const allowed = await canAccessStudentProfile(userDetail, studentDetails)

    if (!allowed) {
      throw new AppError(403, 'Access denied')
    }

    const user = await User.findById(studentId).select('name email phone status').lean()
    if (!user) {
      throw new AppError(404, 'User account not found')
    }

    const currentEnrollment = await Enrollment.findOne({
      studentId: studentDetails._id,
      result: 'active',
    })
      .populate('classId', 'name')
      .populate('sectionId', 'name')
      .populate('sessionId', 'academicSession')
      .lean()

    const parents = await Parent.find({ 'children.studentId': studentId })
      .populate('userId', 'name email phone')
      .lean()

    const parentList = parents.map((parent) => ({
      parentId: parent._id,
      name:
        parent.studentId?.name ||
        parent.guardianName ||
        `${parent.fatherName} ${parent.motherName}`,
      email: parent.studentId?.email,
      phone: parent.studentId?.phone,
      relation:
        parent.children.find((c) => c.studentId.toString() === studentId.toString())?.relation ||
        'guardian',
      occupation: parent.occupation,
      address: parent.address,
    }))

    const profile = {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        status: user.status,
      },
      student: {
        id: studentDetails._id,
        admissionNumber: studentDetails.admissionNumber,
        firstName: studentDetails.firstName,
        lastName: studentDetails.lastName,
        dob: studentDetails.dob,
        gender: studentDetails.gender,
        address: studentDetails.address,
        previousSchool: studentDetails.previousSchool,
        avatarUrl: studentDetails.avatarUrl,
        isActive: studentDetails.isActive,
        isPortalAccessible: studentDetails.isPortalAccessible,
        school: studentDetails.schoolId?.name,
        admissionSession: studentDetails.admissionSessionId?.academicSession,
      },
      currentEnrollment: currentEnrollment
        ? {
            class: currentEnrollment.classId?.name,
            section: currentEnrollment.sectionId?.name,
            session: currentEnrollment.sessionId?.academicSession,
            rollNumber: currentEnrollment.rollNumber,
            enrolledAt: currentEnrollment.enrolledAt,
          }
        : null,
      parents: parentList,
    }

    return profile
  },

  submitAssignment: async (studentId, schoolId, assignmentId, classId, sectionId, files) => {
    try {
      // =========================
      // VALIDATION
      // =========================
      if (!studentId) {
        return { success: false, message: 'Unauthorized' }
      }

      if (!assignmentId) {
        return { success: false, message: 'Assignment id is required' }
      }

      if (!classId) {
        return { success: false, message: 'Class id is required.' }
      }

      if (!files || !files.length) {
        return { success: false, message: 'Files is required.' }
      }

      // =========================
      // STUDENT
      // =========================
      const student = await Enrollment.findOne({
        studentId: studentId,
        schoolId: schoolId,
      })

      if (!student) {
        return { success: false, message: 'Student not found.' }
      }
      console.log('Student found:', student)
      // =========================
      // ASSIGNMENT
      // =========================
      // const assignment = await Assignment.findOne({
      //   _id: assignmentId,
      //   classId,
      //   sectionId,
      //   schoolId,
      // })

      // if (!assignment) {
      //   return { success: false, message: 'Assignment not found.' }
      // }
      const assignment = await Assignment.findById(assignmentId)

      if (!assignment) {
        return { success: false, message: 'Assignment not found.' }
      }

      // check school
      if (assignment.schoolId.toString() !== schoolId.toString()) {
        return {
          success: false,
          message: 'Unauthorized access to this assignment.',
        }
      }

      // check class
      if (assignment.classId.toString() !== classId) {
        return {
          success: false,
          message: 'Invalid class for this assignment.',
        }
      }

      // check section
      if (assignment.sectionId.toString() !== sectionId) {
        return {
          success: false,
          message: 'This section is not assigned to this assignment.',
        }
      }

      // =========================
      // DUPLICATE CHECK
      // =========================
      const alreadySubmitted = await Submission.findOne({
        assignmentId,
        studentId,
      })

      if (alreadySubmitted) {
        return {
          success: false,
          message: 'Assignment already submitted.',
        }
      }

      // =========================
      // TEMP FILE CREATION
      // =========================
      const tmpDir = '/tmp'

      const processedFiles = files.map((file) => {
        const uniqueName =
          Date.now() + '-' + Math.round(Math.random() * 1e9) + path.extname(file.originalname)

        const tempPath = path.join(tmpDir, uniqueName)

        fs.writeFileSync(tempPath, file.buffer)

        file.path = tempPath

        return file
      })

      // =========================
      // UPLOAD TO CLOUDINARY
      // =========================
      const uploadedFiles = []

      for (const file of processedFiles) {
        const cloud = await uploadToCloudinary(file.path, 'assignment_submissions')

        uploadedFiles.push(cloud)
      }

      // =========================
      // SAVE SUBMISSION
      // =========================
      const submission = new Submission({
        schoolId,
        assignmentId,
        studentId,
        classId,
        sectionId,
        files: uploadedFiles,
      })

      const saved = await submission.save()

      return {
        success: true,
        message: 'Assignment submitted successfully.',
        data: saved,
      }
    } catch (error) {
      console.error('Submit Assignment Service Error:', error)

      return {
        success: false,
        message: 'Assignment submission failed.',
        data: { error: error.message },
      }
    }
  },
  //  getAssignmentsForStudent : async (
  //   studentId,
  //   schoolId,
  //   title,
  //   subjectId,
  //   page = 1,
  //   limit = 10
  // ) => {
  //   try {
  //     // =========================
  //     // VALIDATION
  //     // =========================
  //     if (!studentId) {
  //       return { success: false, message: 'STUDENT_ID_REQUIRED' }
  //     }

  //     if (!schoolId) {
  //       return { success: false, message: 'SCHOOL_ID_REQUIRED' }
  //     }

  //     // =========================
  //     // FIND ENROLLMENT
  //     // =========================
  //     const enrollment = await Enrollment.findOne({
  //       schoolId,
  //       studentId,
  //     }).select('classId sectionId')
  // console.log('Enrollment found:', enrollment)
  //     if (!enrollment) {
  //       return { success: false, message: 'ENROLLMENT_NOT_FOUND' }
  //     }

  //     const { classId, sectionId } = enrollment

  //     // =========================
  //     // FILTER
  //     // =========================
  //     const filter = {
  //       schoolId,
  //       classId,
  //       sectionId,
  //     }

  //     if (title) {
  //       filter.title = { $regex: title, $options: 'i' }
  //     }

  //     if (subjectId) {
  //       filter.subjectId = subjectId
  //     }

  //     const skip = (page - 1) * limit

  //     // =========================
  //     // FETCH ASSIGNMENTS
  //     // =========================
  //     const [assignments, total] = await Promise.all([
  //       Assignment.find(filter)
  //         .populate('subjectId', 'name')
  //         .populate('uploadedBy', 'firstName lastName')
  //         .sort({ createdAt: -1 })
  //         .skip(skip)
  //         .limit(limit),

  //       Assignment.countDocuments(filter),
  //     ])
  //     console.log('Assignments fetched:', assignments.length, 'Total:', total)

  //     // =========================
  //     // OPTIONAL: ADD SUBMISSION STATUS (ADVANCED)
  //     // =========================
  //     const submissions = await Submission.find({
  //       studentId,
  //       assignmentId: { $in: assignments.map((a) => a._id) },
  //     }).select('assignmentId status')

  //     const submissionMap = {}
  //     submissions.forEach((s) => {
  //       submissionMap[s.assignmentId.toString()] = s.status
  //     })

  //     const enrichedAssignments = assignments.map((a) => ({
  //       ...a.toObject(),
  //       submissionStatus: submissionMap[a._id.toString()] || 'Pending',
  //     }))

  //     return {
  //       success: true,
  //       message: 'ASSIGNMENTS_FETCHED_SUCCESSFULLY',
  //       data: {
  //         assignments: enrichedAssignments,
  //         pagination: {
  //           total,
  //           page,
  //           limit,
  //           totalPages: Math.ceil(total / limit),
  //         },
  //       },
  //     }
  //   } catch (error) {
  //     console.error('❌ getAssignmentsForStudent Service Error:', error)

  //     return {
  //       success: false,
  //       message: 'FAILED_TO_FETCH_ASSIGNMENTS',
  //       data: { error: error.message },
  //     }
  //   }
  // }

  getAssignmentsForStudentService: async ({
    studentId,
    schoolId,
    title,
    subjectId,
    page = 1,
    limit = 10,
  }) => {
    try {
      console.log('Input Params:', { studentId, schoolId, title, subjectId, page, limit })
      // =========================
      // VALIDATION
      // =========================
      if (!studentId || !schoolId) {
        return { success: false, message: 'Student or school id missing' }
      }

      // =========================
      // CONVERT TO ObjectId (🔥 FIX)
      // =========================
      const studentObjId = new mongoose.Types.ObjectId(studentId)
      const schoolObjId = new mongoose.Types.ObjectId(schoolId)

      // =========================
      // FIND ENROLLMENT
      // =========================
      const enrollment = await Enrollment.findOne({
        studentId: studentObjId,
        schoolId: schoolObjId,
      }).select('classId sectionId')
      console.log('Enrollment found:', enrollment)
      if (!enrollment) {
        return { success: false, message: 'Enrollment not found.' }
      }

      const classObjId = new mongoose.Types.ObjectId(enrollment.classId)
      const sectionObjId = new mongoose.Types.ObjectId(enrollment.sectionId)

      // =========================
      // BUILD FILTER (🔥 STRICT MATCH)
      // =========================
      const filter = {
        schoolId: schoolObjId,
        classId: classObjId,
        sectionId: sectionObjId,
      }

      if (title) {
        filter.title = { $regex: title, $options: 'i' }
      }

      if (subjectId) {
        filter.subjectId = new mongoose.Types.ObjectId(subjectId)
      }

      console.log('FINAL FILTER:', filter)

      const skip = (page - 1) * limit

      // =========================
      // FETCH ASSIGNMENTS
      // =========================
      const [assignments, total] = await Promise.all([
        Assignment.find(filter)
          .populate('subjectId', 'name')
          .populate('uploadedBy', 'firstName lastName')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),

        Assignment.countDocuments(filter),
      ])

      console.log('Assignments found:', assignments.length)

      // =========================
      // HANDLE EMPTY DATA (🔥 IMPORTANT)
      // =========================
      if (!assignments.length) {
        return {
          success: true,
          message: 'No assignments found for this class and section.',
          data: {
            assignments: [],
            pagination: {
              total: 0,
              page,
              limit,
              totalPages: 0,
            },
          },
        }
      }

      // =========================
      // SUBMISSION STATUS
      // =========================
      const submissions = await Submission.find({
        studentId: studentObjId,
        assignmentId: { $in: assignments.map((a) => a._id) },
      }).select('assignmentId status')
      console.log('Submissions found:', submissions.length)
      const submissionMap = {}
      submissions.forEach((s) => {
        submissionMap[s.assignmentId.toString()] = s.status
      })

      const enrichedAssignments = assignments.map((a) => ({
        ...a,
        submissionStatus: submissionMap[a._id.toString()] || 'Pending',
      }))

      // =========================
      // RESPONSE
      // =========================
      return {
        success: true,
        message: 'ASSIGNMENTS_FETCHED_SUCCESSFULLY',
        data: {
          assignments: enrichedAssignments,
          pagination: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
          },
        },
      }
    } catch (error) {
      console.error('❌ getAssignmentsForStudent Service Error:', error)

      return {
        success: false,
        message: 'FAILED_TO_FETCH_ASSIGNMENTS',
        data: { error: error.message },
      }
    }
  },
  getStudentSubjects: async ({ studentId, schoolId }) => {
    // 1️⃣ Find student enrollment
    // const enrollment = await Enrollment.findOne({
    //   studentId,
    //   schoolId,
    //   sessionId,

    // })
    const session = await AcademicSession.findOne({
      status: 'active',
      schoolId,
    }).lean()
    // const student = await StudentDetails.findOne({
    //   userId: studentId,
    //   schoolId,
    // }).lean()
    const enrollment = await Enrollment.findOne({
      studentId: studentId,
      schoolId,
      sessionId: session._id,
    })
    // console.log('Enrollment found:', enrollment)
    // console.log('Session found:', session)
    // console.log('Student found:', student)
    if (!session) {
      return {
        success: false,
        message: 'Student enrollment not found for the given session',
        data: null,
      }
    }

    // 2️⃣ Get class with subjects
    const classData = await Class.findOne({
      _id: enrollment.classId,
      schoolId,
    })
      .populate({
        path: 'subjects',
        select: '_id name',
      })
      .lean()

    if (!classData) {
      return {
        success: false,
        message: 'Class not found for the enrolled student',
        data: null,
      }
    }

    return {
      classId: classData._id,
      className: classData.name,
      subjects: classData.subjects,
    }
  },
  getStudentProfileDashboardService: async ({ userId, schoolId }) => {
    if (!userId || !schoolId) {
      throw new AppError(400, 'User and school context are required')
    }

    if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid user or school id')
    }

    const userObjectId = new mongoose.Types.ObjectId(userId)
    const schoolObjectId = new mongoose.Types.ObjectId(schoolId)

    const [user, studentDetail, activeSession] = await Promise.all([
      User.findOne({ _id: userObjectId, school_id: schoolObjectId, status: 'active' })
        .select('_id name email phone')
        .lean(),
      StudentDetails.findOne({
        userId: userObjectId,
        schoolId: schoolObjectId,
        isActive: true,
      }).lean(),
      AcademicSession.findOne({ schoolId: schoolObjectId, status: 'active' })
        .select('_id academicSession startDate endDate')
        .lean(),
    ])

    if (!user) {
      throw new AppError(404, 'Active student user not found')
    }

    if (!studentDetail) {
      throw new AppError(404, 'Student profile not found')
    }

    const enrollment =
      (await resolveActiveEnrollment({
        schoolObjectId,
        userObjectId,
        studentDetailId: studentDetail._id,
        sessionId: activeSession?._id,
      })) ||
      (await resolveActiveEnrollment({
        schoolObjectId,
        userObjectId,
        studentDetailId: studentDetail._id,
      }))

    if (!enrollment) {
      throw new AppError(404, 'Active enrollment not found for student')
    }

    const [classDoc, examResults] = await Promise.all([
      Class.findOne({ _id: enrollment.classId, schoolId: schoolObjectId })
        .populate('subjects', '_id name')
        .select('_id name subjects')
        .lean(),
      ExamResult.find({
        schoolId: schoolObjectId,
        studentId: studentDetail._id,
      })
        .populate('examId', 'name startDate endDate status')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ])

    const attendanceMatch = {
      schoolId: schoolObjectId,
      type: 'student',
      classId: enrollment.classId,
      sectionId: enrollment.sectionId,
    }

    if (activeSession?.startDate && activeSession?.endDate) {
      attendanceMatch.date = {
        $gte: new Date(activeSession.startDate),
        $lte: new Date(activeSession.endDate),
      }
    }

    const attendanceRows = await Attendance.aggregate([
      { $match: attendanceMatch },
      { $unwind: '$studentEntries' },
      {
        $match: {
          'studentEntries.studentId': { $in: [userObjectId, studentDetail._id] },
        },
      },
      {
        $project: {
          date: 1,
          status: '$studentEntries.status',
        },
      },
      { $sort: { date: 1 } },
    ])

    let totalWorkingDays = 0
    let daysPresent = 0
    let daysAbsent = 0
    const attendanceGraphMap = new Map()
    const attendanceTrend = []

    for (const row of attendanceRows) {
      const dateObj = new Date(row.date)
      const dateIso = dateObj.toISOString().split('T')[0]
      const monthKey = `${dateObj.getUTCFullYear()}-${dateObj.getUTCMonth()}`
      const monthLabel = monthLabels[dateObj.getUTCMonth()]

      if (!attendanceGraphMap.has(monthKey)) {
        attendanceGraphMap.set(monthKey, {
          label: monthLabel,
          present: 0,
          absent: 0,
          year: dateObj.getUTCFullYear(),
          monthIndex: dateObj.getUTCMonth(),
        })
      }

      const monthBucket = attendanceGraphMap.get(monthKey)

      if (row.status === 'absent') {
        daysAbsent += 1
        totalWorkingDays += 1
        monthBucket.absent += 1
      } else if (['present', 'late', 'half-day'].includes(row.status)) {
        daysPresent += 1
        totalWorkingDays += 1
        monthBucket.present += 1
      }

      attendanceTrend.push({
        date: dateIso,
        status: row.status,
      })
    }

    const attendancePercentage =
      totalWorkingDays > 0 ? Number(((daysPresent / totalWorkingDays) * 100).toFixed(2)) : 0

    const monthlyBuckets = [...attendanceGraphMap.values()].sort((a, b) => {
      if (a.year === b.year) return a.monthIndex - b.monthIndex
      return a.year - b.year
    })

    // Chart guidance:
    // - attendance_summary.percentage => Donut chart
    // - attendance_graph => Bar chart
    // - attendance_trend => Line chart
    // - recent_results (future subject-wise expansion) => Radar chart
    return {
      student: {
        id: studentDetail._id,
        userId: user._id,
        name: user.name || `${studentDetail.firstName} ${studentDetail.lastName}`.trim(),
        firstName: studentDetail.firstName,
        lastName: studentDetail.lastName,
        admissionNumber: studentDetail.admissionNumber,
        dob: studentDetail.dob,
        gender: studentDetail.gender,
        class: {
          id: enrollment.classId,
          name: enrollment.className || classDoc?.name || null,
        },
        section: {
          id: enrollment.sectionId,
          name: enrollment.sectionName || null,
        },
        rollNumber: enrollment.rollNumber || null,
        contact: {
          email: user.email || null,
          phone: user.phone || null,
          address: studentDetail.address || null,
        },
      },
      academic: {
        activeSession: activeSession
          ? {
              id: activeSession._id,
              name: activeSession.academicSession,
              startDate: activeSession.startDate,
              endDate: activeSession.endDate,
            }
          : null,
        subjects: (classDoc?.subjects || []).map((subject) => ({
          id: subject._id,
          name: subject.name,
        })),
      },
      attendance_summary: {
        total_days: totalWorkingDays,
        present: daysPresent,
        absent: daysAbsent,
        percentage: attendancePercentage,
      },
      attendance_graph: {
        labels: monthlyBuckets.map((bucket) => bucket.label),
        present: monthlyBuckets.map((bucket) => bucket.present),
        absent: monthlyBuckets.map((bucket) => bucket.absent),
      },
      attendance_trend: attendanceTrend,
      recent_results: examResults.map((item) => ({
        examId: item.examId?._id || null,
        examName: item.examId?.name || null,
        examStatus: item.examId?.status ? normalizeExamStatus(item.examId.status) : null,
        totalMarks: item.totalMarks,
        percentage: item.percentage,
        grade: item.grade,
        resultStatus: item.resultStatus,
      })),
    }
  },
  getStudentExamTimetableService: async ({ userId, schoolId }) => {
    if (!userId || !schoolId) {
      throw new AppError(400, 'User and school context are required')
    }

    if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new AppError(422, 'Invalid user or school id')
    }

    const userObjectId = new mongoose.Types.ObjectId(userId)
    const schoolObjectId = new mongoose.Types.ObjectId(schoolId)

    const studentDetail = await StudentDetails.findOne({
      userId: userObjectId,
      schoolId: schoolObjectId,
    }).lean()

    if (!studentDetail) {
      throw new AppError(404, 'Student profile not found')
    }

    const enrollmentRows = await Enrollment.aggregate([
      {
        $match: {
          schoolId: schoolObjectId,
          result: 'active',
          studentId: { $in: [studentDetail._id, userObjectId] },
        },
      },
      { $sort: { createdAt: -1 } },
      { $limit: 1 },
      {
        $lookup: {
          from: 'classes',
          localField: 'classId',
          foreignField: '_id',
          as: 'classDoc',
        },
      },
      {
        $lookup: {
          from: 'sections',
          localField: 'sectionId',
          foreignField: '_id',
          as: 'sectionDoc',
        },
      },
      {
        $project: {
          _id: 1,
          studentId: 1,
          classId: 1,
          sectionId: 1,
          className: { $arrayElemAt: ['$classDoc.name', 0] },
          sectionName: { $arrayElemAt: ['$sectionDoc.name', 0] },
        },
      },
    ])

    const enrollment = enrollmentRows[0]
    if (!enrollment) {
      throw new AppError(404, 'Active enrollment not found for student')
    }

    const timetable = await ExamSubject.aggregate([
      {
        $match: {
          schoolId: schoolObjectId,
        },
      },
      {
        $lookup: {
          from: 'exams',
          localField: 'examId',
          foreignField: '_id',
          as: 'exam',
          pipeline: [
            {
              $match: {
                schoolId: schoolObjectId,
                classId: enrollment.classId,
                isDeleted: false,
                status: { $in: [...PUBLIC_TIMETABLE_STATUSES, EXAM_STATUS.LEGACY_PUBLISHED] },
              },
            },
          ],
        },
      },
      { $unwind: '$exam' },
      {
        $lookup: {
          from: 'subjects',
          localField: 'subjectId',
          foreignField: '_id',
          as: 'subject',
          pipeline: [
            {
              $match: {
                schoolId: schoolObjectId,
              },
            },
          ],
        },
      },
      { $unwind: '$subject' },
      {
        $project: {
          _id: 0,
          examId: '$exam._id',
          examName: '$exam.name',
          examStatus: '$exam.status',
          subjectId: '$subject._id',
          subject: '$subject.name',
          examDate: '$examDate',
          examTime: {
            $dateToString: { format: '%H:%M', date: '$examDate', timezone: 'Asia/Kolkata' },
          },
          examType: null,
          maxMarks: 1,
          passMarks: 1,
        },
      },
      { $sort: { examDate: 1 } },
    ])

    return {
      studentId: studentDetail._id,
      class: {
        id: enrollment.classId,
        name: enrollment.className || null,
      },
      section: {
        id: enrollment.sectionId,
        name: enrollment.sectionName || null,
      },
      timetable: timetable.map((row) => ({
        ...row,
        examStatus: row.examStatus ? normalizeExamStatus(row.examStatus) : row.examStatus,
      })),
    }
  },
  getStudentSubmissionsService: async ({ studentId, schoolId, page = 1, limit = 10 }) => {
    try {
      if (!studentId || !schoolId) {
        return { success: false, message: 'STUDENT_OR_SCHOOL_ID_REQUIRED' }
      }

      const studentObjId = new mongoose.Types.ObjectId(studentId)
      const schoolObjId = new mongoose.Types.ObjectId(schoolId)

      const skip = (page - 1) * limit

      const submissions = await Submission.aggregate([
        {
          $match: {
            studentId: studentObjId,
            schoolId: schoolObjId,
          },
        },

        // 🔥 JOIN ASSIGNMENT
        {
          $lookup: {
            from: 'assignments',
            localField: 'assignmentId',
            foreignField: '_id',
            as: 'assignmentData',
          },
        },
        {
          $unwind: {
            path: '$assignmentData',
            preserveNullAndEmptyArrays: true,
          },
        },

        // SORT + PAGINATION
        { $sort: { createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },

        // FINAL RESPONSE
        {
          $project: {
            files: 1,
            status: 1,
            reviewStatus: 1,
            feedback: 1,
            submittedAt: 1,
            reviewedAt: 1,

            // 🔥 ASSIGNMENT DATA
            assignment: {
              _id: '$assignmentData._id',
              title: '$assignmentData.title',
              description: '$assignmentData.description',
              dueDate: '$assignmentData.dueDate',
            },
          },
        },
      ])

      const total = await Submission.countDocuments({
        studentId: studentObjId,
        schoolId: schoolObjId,
      })

      return {
        success: true,
        message: 'STUDENT_SUBMISSIONS_FETCHED',
        data: {
          submissions,
          pagination: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
          },
        },
      }
    } catch (error) {
      console.error('❌ ERROR:', error)

      return {
        success: false,
        message: 'FAILED_TO_FETCH_SUBMISSIONS',
        error: error.message,
      }
    }
  },
}
