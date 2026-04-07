const mongoose = require('mongoose')
const { AppError } = require('../../utils/AppError')
const Parent = require('./parent.model')
const User = require('../user/user.model')
const StudentDetails = require('../student/studentDetails.model')
const Enrollment = require('../student/enrollment.model')
const Class = require('../class/class.model')
const Section = require('../class/section.model')
const AcademicSession = require('../academic_session/academic_session.model')

module.exports = {
  /**
   * Get parent details with children information
   * @param {string} parentId - Parent ID (optional if fetching by userId)
   * @param {string} schoolId - School ID for multi-tenant support
   * @param {object} user - Authenticated user object
   * @param {string} userId - User ID of parent (optional, used if parentId not provided)
   */
  getParentWithChildren: async (parentId, schoolId, user, userId = null) => {
    try {
      let parent

      // Find parent by parentId or by userId
      if (parentId) {
        parent = await Parent.findOne({
          _id: parentId,
          schoolId,
        }).lean()

        if (!parent) {
          throw new AppError(404, 'Parent not found')
        }
      } else if (userId) {
        parent = await Parent.findOne({
          userId,
          schoolId,
        }).lean()

        if (!parent) {
          throw new AppError(404, 'Parent record not found for this user')
        }
      } else {
        throw new AppError(400, 'Parent ID or User ID is required')
      }

      // Extract student IDs from children array
      const studentIds = parent.children.map((child) => child.studentId)

      if (studentIds.length === 0) {
        // Return parent without children if no children are linked
        return {
          ...parent,
          children: [],
        }
      }

      // Fetch student details for all children
      const studentDetails = await StudentDetails.find({
        userId: { $in: studentIds },
        schoolId,
      })
        .populate({
          path: 'userId',
          model: User,
          select: 'firstName lastName email phone role profilePicture isActive',
        })
        .lean()

      // Fetch enrollment data for current academic session
      const currentSession = await AcademicSession.findOne({
        schoolId,
        isActive: true,
      }).lean()

      let enrollmentData = []
      if (currentSession) {
        enrollmentData = await Enrollment.find({
          schoolId,
          studentId: { $in: studentIds },
          sessionId: currentSession._id,
        })
          .populate({
            path: 'classId',
            model: Class,
            select: 'className classLevel description',
          })
          .populate({
            path: 'sectionId',
            model: Section,
            select: 'sectionName capacity',
          })
          .populate({
            path: 'sessionId',
            model: AcademicSession,
            select: 'sessionName startDate endDate',
          })
          .lean()
      }

      // Enrich student details with enrollment data
      const childrenWithDetails = studentDetails.map((student) => {
        const enrollment = enrollmentData.find(
          (e) => e.studentId.toString() === student._id.toString()
        )

        return {
          studentId: student._id,
          userId: student.userId,
          firstName: student.firstName,
          lastName: student.lastName,
          dob: student.dob,
          gender: student.gender,
          admissionNumber: student.admissionNumber,
          address: student.address,
          avatarUrl: student.avatarUrl,
          isActive: student.isActive,
          isPortalAccessible: student.isPortalAccessible,
          // Relation info from parent's children array
          relation:
            parent.children.find((c) => c.studentId.toString() === student._id.toString())
              ?.relation || 'guardian',
          // Current enrollment details (if in active session)
          currentEnrollment: enrollment
            ? {
                enrollmentId: enrollment._id,
                rollNumber: enrollment.rollNumber,
                class: enrollment.classId,
                section: enrollment.sectionId,
                academicSession: enrollment.sessionId,
                result: enrollment.result,
                enrolledAt: enrollment.enrolledAt,
              }
            : null,
        }
      })

      return {
        parentId: parent._id,
        userId: parent.userId,
        schoolId: parent.schoolId,
        fatherName: parent.fatherName,
        motherName: parent.motherName,
        guardianName: parent.guardianName,
        email: parent.email,
        phone: parent.phone,
        occupation: parent.occupation,
        address: parent.address,
        isActive: parent.isActive,
        createdAt: parent.createdAt,
        updatedAt: parent.updatedAt,
        children: childrenWithDetails,
        childrenCount: childrenWithDetails.length,
      }
    } catch (error) {
      if (error instanceof AppError) {
        throw error
      }
      throw new AppError(500, `Error fetching parent details: ${error.message}`)
    }
  },
}
