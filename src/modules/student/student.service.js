const mongoose = require('mongoose')
const bcrypt = require('bcrypt')
const crypto = require('crypto')
// const { sendEmail } = require('../../utils/email') // assume you have this
const { AppError } = require('../../utils/AppError')
const User = require('../user/user.model')
const StudentDetails = require('./studentDetails.model')
const Parent = require('../parent/parent.model')
const Enrollment = require('./enrollment.model')
const Class = require('../class/class.model')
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
}
