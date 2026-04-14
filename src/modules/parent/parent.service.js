const mongoose = require('mongoose')
const { AppError } = require('../../utils/AppError')
const Parent = require('./parent.model')
const User = require('../user/user.model')
const StudentDetails = require('../student/studentDetails.model')
const Enrollment = require('../student/enrollment.model')
const Class = require('../class/class.model')
const Section = require('../class/section.model')
const StudentPayment = require('../../models/studentPayments.model')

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
          userId: parentId,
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
  getMyChildrenService: async ({ schoolId, userId, page, limit, search, classId, sectionId }) => {
    const skip = (page - 1) * limit

    const parent = await Parent.findOne({ userId, schoolId }).lean()
    if (!parent) {
      throw new AppError(404, 'Parent not found')
    }

    const studentIds = parent.children.map((c) => c.studentId)

    const matchStage = {
      schoolId: new mongoose.Types.ObjectId(schoolId),
      userId: { $in: studentIds },
    }

    if (search) {
      matchStage.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { admissionNumber: { $regex: search, $options: 'i' } },
      ]
    }

    const pipeline = [
      { $match: matchStage },

      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: '$user' },

      {
        $lookup: {
          from: 'enrollments',
          let: { studentId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ['$studentId', '$$studentId'] },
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
            { $unwind: { path: '$class', preserveNullAndEmptyArrays: true } },

            {
              $lookup: {
                from: 'sections',
                localField: 'sectionId',
                foreignField: '_id',
                as: 'section',
              },
            },
            { $unwind: { path: '$section', preserveNullAndEmptyArrays: true } },
          ],
          as: 'enrollment',
        },
      },
      { $unwind: { path: '$enrollment', preserveNullAndEmptyArrays: true } },
      ...(classId
        ? [
          {
            $match: {
              'enrollment.classId': new mongoose.Types.ObjectId(classId),
            },
          },
        ]
        : []),

      ...(sectionId
        ? [
          {
            $match: {
              'enrollment.sectionId': new mongoose.Types.ObjectId(sectionId),
            },
          },
        ]
        : []),
      {
        $project: {
          _id: 0, // remove default _id

          admissionNumber: 1,
          firstName: 1,
          lastName: 1,
          gender: 1,

          // ✅ user object with userId inside
          user: {
            userId: '$userId', // 🔥 moved here
            firstName: '$user.firstName',
            lastName: '$user.lastName',
            email: '$user.email',
            phone: '$user.phone',
          },

          class: '$enrollment.class',
          section: '$enrollment.section',
          rollNumber: '$enrollment.rollNumber',
        },
      },
      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limit }],
          total: [{ $count: 'count' }],
        },
      },
    ]

    const result = await StudentDetails.aggregate(pipeline)

    return {
      data: result[0].data,
      total: result[0].total[0]?.count || 0,
      page,
      limit,
    }
  },
  getMyChildrenAssignmentsService: async ({ userId, schoolId, page, limit }) => {
    const skip = (page - 1) * limit

    const parent = await Parent.findOne({ userId, schoolId }).lean()

    if (!parent) throw new AppError(404, 'Parent not found')

    const studentIds = parent.children.map((c) => c.studentId)

    const pipeline = [
      {
        $match: {
          userId: { $in: studentIds },
          schoolId: new mongoose.Types.ObjectId(schoolId),
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: 'enrollments',
          localField: 'userId',
          foreignField: 'studentId',
          as: 'enrollment',
        },
      },
      { $unwind: '$enrollment' },
      {
        $lookup: {
          from: 'assignments',
          let: {
            classId: '$enrollment.classId',
            sectionId: '$enrollment.sectionId',
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$classId', '$$classId'] },
                    { $eq: ['$sectionId', '$$sectionId'] },
                  ],
                },
              },
            },
          ],
          as: 'assignment',
        },
      },
      { $unwind: { path: '$assignment', preserveNullAndEmptyArrays: true } },

      {
        $lookup: {
          from: 'submissions',
          let: {
            studentId: '$userId',
            assignmentId: '$assignment._id',
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$studentId', '$$studentId'] },
                    { $eq: ['$assignmentId', '$$assignmentId'] },
                  ],
                },
              },
            },
          ],
          as: 'submission',
        },
      },
      { $unwind: { path: '$submission', preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: 'subjects', // ⚠️ check your actual collection name
          localField: 'assignment.subjectId',
          foreignField: '_id',
          as: 'subject',
        },
      },
      { $unwind: { path: '$subject', preserveNullAndEmptyArrays: true } },
      // 📦 Final Response
      {
        $project: {
          studentId: '$userId',

          studentName: {
            $cond: {
              if: { $ne: ['$user.name', null] },
              then: '$user.name',
              else: {
                $concat: [
                  { $ifNull: ['$user.firstName', ''] },
                  ' ',
                  { $ifNull: ['$user.lastName', ''] },
                ],
              },
            },
          },

          assignmentId: '$assignment._id',
          title: '$assignment.title',

          // ✅ FIXED SUBJECT (REAL FIX)
          subject: {
            $ifNull: ['$subject.name', 'N/A'],
          },

          dueDate: '$assignment.dueDate',

          submissionStatus: {
            $ifNull: ['$submission.status', 'Pending'],
          },

          submittedAt: '$submission.submittedAt',
        },
      },
      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limit }],
          total: [{ $count: 'count' }],
        },
      },
    ]

    const result = await StudentDetails.aggregate(pipeline)

    return {
      data: result[0].data,
      total: result[0].total[0]?.count || 0,
      page,
      limit,
    }
  },
  getParentPayments: async ({ userId, schoolId }) => {
    try {
      // =========================
      // STEP 1: GET PARENT
      // =========================
      const parent = await Parent.findOne({
        userId: new mongoose.Types.ObjectId(userId),
        schoolId: new mongoose.Types.ObjectId(schoolId),
      }).lean()

      if (!parent) {
        return { success: false, message: 'PARENT_NOT_FOUND' }
      }

      const userStudentIds = parent.children.map((c) => c.studentId)

      if (!userStudentIds.length) {
        return { success: true, data: [] }
      }

      // =========================
      // STEP 2: GET USER DETAILS
      // =========================
      const users = await User.find({
        _id: { $in: userStudentIds },
      })
        .select('_id name')
        .lean()

      const userMap = new Map()
      users.forEach((u) => {
        userMap.set(u._id.toString(), u)
      })

      // =========================
      // STEP 3: FETCH PAYMENTS (DIRECT MATCH TRY)
      // =========================
      const payments = await StudentPayment.find({
        schoolId: new mongoose.Types.ObjectId(schoolId),
      })
        .populate('classId', '_id name')
        .sort({ paymentDate: -1 })
        .lean()

      // =========================
      // STEP 4: MATCH MANUALLY
      // =========================
      const resultMap = new Map()

      payments.forEach((pay) => {
        const user = userMap.get(pay.studentId.toString())

        if (!user) return // skip unmatched

        const key = user._id.toString()

        if (!resultMap.has(key)) {
          resultMap.set(key, {
            student: user,
            payments: [],
          })
        }

        resultMap.get(key).payments.push({
          _id: pay._id,
          class: pay.classId
            ? {
              _id: pay.classId._id,
              name: pay.classId.name,
            }
            : null,
          amount: pay.amount,
          paymentMode: pay.paymentMode,
          status: pay.status,
          paymentDate: pay.paymentDate,
          remark: pay.remark || null,
        })
      })

      return {
        success: true,
        message: 'PARENT_PAYMENTS_FETCHED',
        data: Array.from(resultMap.values()),
      }
    } catch (error) {
      return {
        success: false,
        message: 'FAILED_TO_FETCH_PAYMENTS',
        data: { error: error.message },
      }
    }
  },
  getMyChildrenFeesService: async ({ userId, schoolId, page, limit }) => {
    const skip = (page - 1) * limit

    const parent = await Parent.findOne({ userId, schoolId }).lean()
    if (!parent) throw new AppError(404, 'Parent not found')

    const studentIds = parent.children.map((c) => c.studentId)

    const pipeline = [
      // 🎯 Students
      {
        $match: {
          userId: { $in: studentIds },
          schoolId: new mongoose.Types.ObjectId(schoolId),
        },
      },

      // 👤 User
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },

      // 🎓 Enrollment (for class)
      {
        $lookup: {
          from: 'enrollments',
          localField: '_id',
          foreignField: 'studentId',
          as: 'enrollment',
        },
      },
      { $unwind: { path: '$enrollment', preserveNullAndEmptyArrays: true } },

      // 🏫 Class
      {
        $lookup: {
          from: 'classes',
          localField: 'enrollment.classId',
          foreignField: '_id',
          as: 'class',
        },
      },
      { $unwind: { path: '$class', preserveNullAndEmptyArrays: true } },

      // 💳 Payments
      {
        $lookup: {
          from: 'studentpayments',
          localField: '_id',   // ✅ correct
          foreignField: 'studentId',
          as: 'payments',
        },
      },

      // 📊 Calculations
      {
        $addFields: {
          totalPaid: {
            $sum: {
              $map: {
                input: '$payments',
                as: 'p',
                in: {
                  $cond: [
                    { $eq: ['$$p.status', 'SUCCESS'] },
                    '$$p.amount',
                    0,
                  ],
                },
              },
            },
          },

          // 👉 assume total fee (you can replace with DB value)
          totalFee: 50000,
        },
      },

      // ➕ Pending + Status
      {
        $addFields: {
          pendingAmount: {
            $subtract: ['$totalFee', '$totalPaid'],
          },

          paymentStatus: {
            $cond: [
              { $eq: ['$totalPaid', 0] },
              'Pending',
              {
                $cond: [
                  { $gte: ['$totalPaid', '$totalFee'] },
                  'Paid',
                  'Partial',
                ],
              },
            ],
          },
        },
      },

      // 📦 Final Response
      {
        $project: {
          _id: 0,

          student: {
            userId: '$userId',
            name: '$user.name',
            email: '$user.email',
            phone: '$user.phone',

            // ✅ MOVE CLASS HERE
            className: '$class.name',
            classId: '$class._id',
          },

          totalFee: 1,
          totalPaid: 1,
          pendingAmount: 1,
          paymentStatus: 1,

          payments: {
            $map: {
              input: '$payments',
              as: 'p',
              in: {
                amount: '$$p.amount',
                paymentMode: '$$p.paymentMode',
                status: '$$p.status',
                paymentDate: '$$p.paymentDate',
              },
            },
          },
        },
      },

      // 📊 Pagination
      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limit }],
          total: [{ $count: 'count' }],
        },
      },
    ]

    const result = await StudentDetails.aggregate(pipeline)

    return {
      data: result[0].data,
      total: result[0].total[0]?.count || 0,
      page,
      limit,
    }
  }
}
