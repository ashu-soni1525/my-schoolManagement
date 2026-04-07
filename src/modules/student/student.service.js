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

// Helper: generate random password
const generateRandomPassword = () => crypto.randomBytes(8).toString('hex')

// Helper: generate unique admission number
const generateAdmissionNumber = async (schoolId, prefix = 'STU') => {
  // Get current academic year (or use current year)
  const year = new Date().getFullYear()
  // Find the latest admission number for this school (e.g., STU-2025-XXXX)
  const lastStudent = await StudentDetails.findOne({
    schoolId,
    admissionNumber: { $regex: `^${prefix}-${year}-` },
  })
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

module.exports = {
  enrollStudent: async (data, schoolId, adminId) => {
    const {
      // Student fields
      firstName,
      lastName,
      dob,
      gender,
      email: studentEmail,
      phone: studentPhone,
      studentRoleId, // role ID for student
      address,
      previousSchool,
      admissionNumber,
      // Parent fields
      parentEmail,
      parentPhone,
      parentRoleId, // role ID for parent
      fatherName,
      motherName,
      guardianName,
      relation = 'guardian',
      parentAddress,
      parentOccupation,
      // Enrollment fields
      classId,
      sectionId,
      sessionId,
      rollNumber,
    } = data

    // ─── Validate mandatory fields ─────────────────────────────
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
    if (!classId || !sectionId || !sessionId) {
      throw new AppError(400, 'Class, section, and session are required')
    }

    // ─── Fetch related documents ───────────────────────────────
    const [targetSchool, targetClass, targetSection, targetSession, studentRole, parentRole] =
      await Promise.all([
        schoolModel.findById(schoolId),
        Class.findOne({ _id: classId, schoolId }),
        Section.findOne({ _id: sectionId, schoolId }),
        AcademicSession.findOne({ _id: sessionId, schoolId }),
        roleModel.findOne({ _id: studentRoleId }),
        roleModel.findOne({ _id: parentRoleId }),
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

    let sendParentEmail = true

    // ─── Create Student User ───────────────────────────────────
    const existingStudentUser = await User.findOne({ email: studentEmail })
    if (existingStudentUser) throw new AppError(409, 'Student email already registered')
    const studentPassword = generateRandomPassword()
    const studentUser = await User.create({
      school_id: schoolId,
      roleId: studentRoleId,
      email: studentEmail,
      phone: studentPhone,
      name: `${firstName} ${lastName}`,
      password: studentPassword,
      status: 'active',
    })

    // ─── Generate or validate admission number ─────────────────
    let finalAdmissionNumber = admissionNumber
    if (!finalAdmissionNumber) {
      finalAdmissionNumber = await generateAdmissionNumber(schoolId, 'STU')
    } else {
      const existing = await StudentDetails.findOne({
        schoolId,
        admissionNumber: finalAdmissionNumber,
      })
      if (existing) throw new AppError(409, 'Admission number already exists for this school')
    }

    // ─── Create StudentDetails ─────────────────────────────────
    const studentDetails = await StudentDetails.create({
      userId: studentUser._id,
      schoolId,
      admissionNumber: finalAdmissionNumber,
      admissionSessionId: sessionId,
      firstName,
      lastName,
      dob,
      gender,
      address,
      previousSchool,
      isActive: true,
      isPortalAccessible: true,
    })

    // ─── Handle Parent (User + Parent profile) ─────────────────
    let parentUser = await User.findOne({ email: parentEmail })
    let parentProfile
    let parentPassword = null

    if (!parentUser) {
      // Create new parent User
      parentPassword = generateRandomPassword()
      parentUser = await User.create({
        school_id: schoolId,
        roleId: parentRoleId,
        email: parentEmail,
        phone: parentPhone,
        name: guardianName || fatherName || 'Parent',
        password: parentPassword,
        status: 'active',
      })
    } else {
      // Ensure user has parent role
      if (parentUser.roleId.toString() !== parentRoleId) {
        throw new AppError(409, 'User with this email exists but not as a parent')
      }
    }

    // Find or create Parent profile
    parentProfile = await Parent.findOne({ userId: parentUser._id, schoolId })
    if (!parentProfile) {
      parentProfile = await Parent.create({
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
      })
    }

    // Link student to parent's children array
    const alreadyLinked = parentProfile.children.some(
      (c) => c.studentId.toString() === studentUser._id.toString() // ← store user._id
    )
    if (!alreadyLinked) {
      sendParentEmail = false
      parentProfile.children.push({
        studentId: studentUser._id, // ← store User._id, not StudentDetails._id
        relation,
        isPrimary: parentProfile.children.length === 0,
        linkedAt: new Date(),
      })
      await parentProfile.save()
    }

    // ─── Create Enrollment ─────────────────────────────────────
    const enrollment = await Enrollment.create({
      schoolId,
      studentId: studentDetails._id,
      classId,
      sessionId,
      sectionId,
      rollNumber: rollNumber || '',
      result: 'active',
      enrolledBy: adminId,
      enrolledAt: new Date(),
    })

    // ─── Send student credentials email ────────────────────────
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
    // Only send parent email if a new parent was created AND the flag is true
    if (parentPassword && sendParentEmail === true) {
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

    // Fire both promises in the background (do not await)
    Promise.all([studentEmailPromise, parentEmailPromise].filter(Boolean)).catch(() => {})

    // Optional: log passwords (only for debugging)
    console.log('Student password:', studentPassword)
    console.log('Parent password:', parentPassword)

    return {
      student: studentDetails,
      parent: parentProfile,
      enrollment,
    }
  },

  getAllStudents: async (schoolId, query, requestingUser) => {
    const { page = 1, limit = 10, search = '', status, classId, sectionId, sessionId } = query
    const skip = (page - 1) * limit

    // 1. Build filter for StudentDetails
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

    let studentDetails = await StudentDetails.find(studentFilter)
      .select('_id userId firstName lastName admissionNumber isActive')
      .lean()
    let studentIds = studentDetails.map((s) => s._id)
    let userIds = studentDetails.map((s) => s.userId)

    let enrollmentFilter = { schoolId }
    if (classId) enrollmentFilter.classId = classId
    if (sectionId) enrollmentFilter.sectionId = sectionId
    if (sessionId) enrollmentFilter.sessionId = sessionId
    enrollmentFilter.result = 'active'

    let enrollments = await Enrollment.find(enrollmentFilter)
      .select('studentId classId sectionId sessionId')
      .lean()
    const enrolledStudentIds = enrollments.map((e) => e.studentId)

    studentIds = studentIds.filter((id) =>
      enrolledStudentIds.some((eid) => eid.toString() === id.toString())
    )
    studentDetails = studentDetails.filter((s) => studentIds.includes(s._id))
    userIds = studentDetails.map((s) => s.userId)

    const total = studentDetails.length
    const paginatedDetails = studentDetails.slice(skip, skip + Number(limit))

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

    const enrollmentMap = new Map()
    for (const enrollment of enrollments) {
      const studentIdStr = enrollment.studentId.toString()
      if (!enrollmentMap.has(studentIdStr)) {
        enrollmentMap.set(studentIdStr, enrollment)
      }
    }

    const students = paginatedDetails.map((detail) => {
      const userId = detail.userId.toString()
      const enrollment = enrollmentMap.get(detail._id.toString())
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
    const studentDetail = await StudentDetails.findOne({ _id: studentId, schoolId }).lean()
    if (!studentDetail) throw new AppError(404, 'Student not found')

    const user = await User.findById(studentDetail.userId)
      .select('-password -accessToken -refreshToken')
      .lean()
    if (!user) throw new AppError(404, 'User account not found for this student')

    const enrollment = await Enrollment.findOne({
      studentId: studentDetail._id,
      schoolId,
      result: 'active',
    })
      .populate('classId sectionId sessionId')
      .lean()

    const parents = await Parent.find({
      schoolId,
      'children.studentId': studentDetail.userId,
    }).lean()

    const parentList = parents.map((p) => ({
      fatherName: p.fatherName,
      motherName: p.motherName,
      guardianName: p.guardianName,
      occupation: p.occupation,
      address: p.address,
      relation: p.children.find((c) => c.studentId.toString() === studentDetail.userId.toString())
        ?.relation,
    }))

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
        currentEnrollment: enrollment
          ? {
              _id: enrollment._id,
              class: enrollment.classId,
              section: enrollment.sectionId,
              session: enrollment.sessionId,
              rollNumber: enrollment.rollNumber,
            }
          : null,
        parents: parentList,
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

  
submitAssignment: async (
  studentId,
  schoolId,
  assignmentId,
  classId,
  files
) => {
  try {
    // =========================
    // VALIDATION
    // =========================
    if (!studentId) {
      return { success: false, message: 'UNAUTHORIZED' }
    }

    if (!assignmentId) {
      return { success: false, message: 'ASSIGNMENT_ID_REQUIRED' }
    }

    if (!classId) {
      return { success: false, message: 'CLASS_ID_REQUIRED' }
    }

    if (!files || !files.length) {
      return { success: false, message: 'FILES_REQUIRED' }
    }

    // =========================
    // STUDENT
    // =========================
 const student = await Enrollment.findOne({
  studentId: studentId,
  schoolId: schoolId
})

if (!student) {
  return { success: false, message: 'STUDENT_NOT_FOUND' }
}
console.log("Student found:", student)
    // =========================
    // ASSIGNMENT
    // =========================
    const assignment = await Assignment.findOne({
      _id: assignmentId,
      classId,
      schoolId,
    })

    if (!assignment) {
      return { success: false, message: 'ASSIGNMENT_NOT_FOUND' }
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
        message: 'ASSIGNMENT_ALREADY_SUBMITTED'
      }
    }

    // =========================
    // TEMP FILE CREATION
    // =========================
    const tmpDir = "/tmp"

    const processedFiles = files.map((file) => {
      const uniqueName =
        Date.now() +
        "-" +
        Math.round(Math.random() * 1e9) +
        path.extname(file.originalname)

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
      const cloud = await uploadToCloudinary(
        file.path,
        "assignment_submissions"
      )

      uploadedFiles.push(cloud)
    }

    // =========================
    // STATUS CHECK
    // =========================
    let status = "Submitted"

    if (new Date() > assignment.dueDate) {
      status = "Late"
    }

    // =========================
    // SAVE SUBMISSION
    // =========================
    const submission = new Submission({
      schoolId,
      assignmentId,
      studentId,
      classId,
      files: uploadedFiles,
      status,
    })

    const saved = await submission.save()

    return {
      success: true,
      message: 'ASSIGNMENT_SUBMITTED_SUCCESSFULLY',
      data: saved
    }

  } catch (error) {
    console.error("Submit Assignment Service Error:", error)

    return {
      success: false,
      message: 'ASSIGNMENT_SUBMISSION_FAILED',
      data: { error: error.message }
    }
  }
}
}
