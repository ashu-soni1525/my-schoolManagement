const { default: mongoose } = require('mongoose')
const roleModel = require('../user/role.model')
const userModel = require('../user/user.model')
const Staff = require('./staff.model')
const Timetable = require('../timetable/timetable.model.js')
const bcrypt = require('bcrypt')
const { getAllClassesPipeline } = require('../../utils/pipeline.js')

const { uploadToCloudinary } = require('../../utils/cloudinary/upload')
const Document = require('../commonDocumentModel/commonDocumentModel')
const classModel = require('../class/class.model')
const TeacherRegistrationTemp = require('../../utils/emailTemplates/TeacherRegistrationTemp.js')
const { sendMail } = require('../../utils/mailer.js')
// Generate random password
const generatePassword = () => {
  const length = 12
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*'
  let password = ''
  for (let i = 0; i < length; i++) {
    password += charset.charAt(Math.floor(Math.random() * charset.length))
  }
  return password
}

// Generate unique employee ID
const generateEmployeeId = async (schoolId) => {
  const timestamp = Date.now().toString().slice(-6)
  const random = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, '0')
  return `EMP-${timestamp}-${random}`
}

// Create Staff

const createStaffService = async (staffData, schoolId) => {
  const session = await mongoose.startSession()
  session.startTransaction()

  try {
    const {
      name,
      workEmail,
      workPhone,
      designation,
      date_of_joining,
      department,
      qualification,
      experience,
      salary,
      roleId,
      contact,
      subjects,
    } = staffData

    /*
    ==========================
    Validate Role
    ==========================
    */

    const role = await roleModel.findById(roleId)

    if (!role) {
      await session.abortTransaction()
      session.endSession()

      return {
        success: false,
        message: 'Invalid role selected',
      }
    }

    if (role?.name === 'TEACHER' && (!subjects || subjects.length === 0)) {
      return {
        success: false,
        message: 'Subjects are required for teacher role',
      }
    }

    /*
    ==========================
    Generate Password
    ==========================
    */
    let autoPassword = null
    if (role.name === 'TEACHER') {
      autoPassword = generatePassword()
    }
    // const autoPassword = generatePassword()

    /*
    ==========================
    Create User
    ==========================
    */

    const newUser = await userModel.create(
      [
        {
          school_id: schoolId,
          name,
          email: workEmail,
          phone: workPhone,
          password: autoPassword,
          status: 'active',
          roleId: role._id,
        },
      ],
      { session }
    )

    const user = newUser[0]

    /*
    ==========================
    Generate Employee ID
    ==========================
    */

    const employeeId = await generateEmployeeId(schoolId)

    /*
    ==========================
    Create Staff
    ==========================
    */

    const staff = await Staff.create(
      [
        {
          school_id: schoolId,
          user_id: user._id,
          employee_id: employeeId,
          designation,
          date_of_joining,
          department,
          qualification,
          experience,
          salary,
          roleId,
          contact,
          subjects,
        },
      ],
      { session }
    )
    if (role.name === 'TEACHER') {
      const html = TeacherRegistrationTemp({
        teacherName: name,
        // schoolName: school.name,
        email: workEmail,
        password: autoPassword,
      })

      await sendMail({
        to: workEmail,
        subject: 'Your Teacher Account Created',
        html,
      })
    }
    await session.commitTransaction()
    session.endSession()

    const newStaff = staff[0]

    /*
    ==========================
    Populate references
    ==========================
    */

    await newStaff.populate('user_id', 'name email phone status')
    await newStaff.populate('roleId', 'name description')

    return {
      success: true,
      message: 'Staff created successfully',
      data: {
        staff: newStaff,
        credentials: {
          email: user.email,
          password: autoPassword,
          note: 'Please change password on first login',
        },
      },
    }
  } catch (error) {
    await session.abortTransaction()
    session.endSession()

    return {
      success: false,
      message: error.message,
    }
  }
}
// Get all Staff
const getAllStaffService = async ({ schoolId, page = 1, limit = 10, search = '', status }) => {
  try {
    const skip = (page - 1) * limit

    const query = {
      school_id: schoolId,
      is_deleted: false,
    }

    if (status) {
      query.status = status
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { employee_id: { $regex: search, $options: 'i' } },
        { designation: { $regex: search, $options: 'i' } },
      ]
    }
    const staff = await Staff.find(query)
      .populate('user_id', 'name email phone status')
      .populate('roleId', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
    const total = await Staff.countDocuments(query)
    return {
      success: true,
      data: staff,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / limit),
      },
    }
  } catch (error) {
    return {
      success: false,
      message: error.message,
    }
  }
}

// // Get Staff by ID

const getStaffByIdService = async (staffId, schoolId) => {
  try {
    const staff = await Staff.findOne({
      _id: staffId,
      school_id: schoolId,
      is_deleted: false,
    })
      .populate('user_id', 'name email phone status')
      .populate('roleId', 'name')
    if (!staff) {
      return {
        success: false,
        message: 'Staff not found',
      }
    }

    // Fetch staff documents
    const documents = await Document.findOne({
      school_id: schoolId,
      user_id: staff.user_id._id,
      roleId: staff.roleId._id,
      // reference_type: 'staff',
    }).select('documents')

    const staffData = staff.toObject()

    staffData.documents = documents
      ? documents.documents
      : {
          aadhar_card: null,
          pan_card: null,
          certificates: [],
        }

    return {
      success: true,
      data: staffData,
    }
  } catch (error) {
    return {
      success: false,
      message: error.message,
    }
  }
}
// const getTeacherByIdService = async (teacherId, schoolId) => {
//   try {

//     const staff = await Staff.findOne({
//       user_id: teacherId,
//       school_id: schoolId,
//       is_deleted: false,
//     })
//       .populate('user_id', 'name email phone status')
//       .populate('roleId', 'name')
// //      .populate('classTeacherOf.classId', '_id name')
// // .populate('classTeacherOf.section', '_id name')

//     if (!staff) {
//       return {
//         success: false,
//         message: 'Staff not found',
//       }
//     }

//     const documents = await Document.findOne({
//       school_id: schoolId,
//       user_id: staff.user_id._id,
//       roleId: staff.roleId._id,
//     }).select('documents')

//     const staffData = staff.toObject()

//     staffData.documents = documents
//       ? documents.documents
//       : {
//           aadhar_card: null,
//           pan_card: null,
//           certificates: [],
//         }

//     return {
//       success: true,
//       data: staffData,
//     }

//   } catch (error) {
//     return {
//       success: false,
//       message: error.message,
//     }
//   }
// }

// const mongoose = require('mongoose')
// const Staff = require('../models/Staff')

const getTeacherByIdService = async (teacherId, schoolId) => {
  try {
    const data = await Staff.aggregate([
      {
        $match: {
          user_id: new mongoose.Types.ObjectId(teacherId),
          school_id: new mongoose.Types.ObjectId(schoolId),
          is_deleted: false,
        },
      },

      // USER
      {
        $lookup: {
          from: 'users',
          localField: 'user_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: '$user' },

      // ROLE
      {
        $lookup: {
          from: 'roles',
          localField: 'roleId',
          foreignField: '_id',
          as: 'role',
        },
      },
      { $unwind: '$role' },

      // SUBJECTS
      {
        $lookup: {
          from: 'subjects',
          localField: 'subjects',
          foreignField: '_id',
          as: 'subjects',
        },
      },

      // CLASS TEACHER OF (SECTION)
      {
        $lookup: {
          from: 'sections',
          let: { teacherId: '$user_id', schoolId: '$school_id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$classTeacherId', '$$teacherId'] },
                    { $eq: ['$schoolId', '$$schoolId'] },
                  ],
                },
              },
            },

            // CLASS
            {
              $lookup: {
                from: 'classes',
                localField: 'classId',
                foreignField: '_id',
                as: 'class',
              },
            },
            { $unwind: '$class' },

            {
              $project: {
                _id: 1,
                name: 1,
                class: {
                  _id: '$class._id',
                  name: '$class.name',
                },
              },
            },
          ],
          as: 'classTeacherOf',
        },
      },

      // DOCUMENTS
      {
        $lookup: {
          from: 'documents',
          let: {
            userId: '$user_id',
            roleId: '$roleId',
            schoolId: '$school_id',
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$user_id', '$$userId'] },
                    { $eq: ['$roleId', '$$roleId'] },
                    { $eq: ['$school_id', '$$schoolId'] },
                  ],
                },
              },
            },
            {
              $project: { documents: 1 },
            },
          ],
          as: 'documents',
        },
      },

      {
        $addFields: {
          documents: {
            $ifNull: [
              { $arrayElemAt: ['$documents.documents', 0] },
              {
                aadhar_card: null,
                pan_card: null,
                certificates: [],
              },
            ],
          },
        },
      },

      {
        $project: {
          employee_id: 1,
          designation: 1,
          department: 1,
          qualification: 1,
          experience: 1,
          salary: 1,
          contact: 1,
          status: 1,
          subjects: { _id: 1, name: 1 },
          classTeacherOf: 1,
          documents: 1,
          user: {
            _id: '$user._id',
            name: '$user.name',
            email: '$user.email',
            phone: '$user.phone',
            status: '$user.status',
          },
          role: {
            _id: '$role._id',
            name: '$role.name',
          },
        },
      },
    ])

    if (!data.length) {
      return {
        success: false,
        message: 'Staff not found',
      }
    }

    return {
      success: true,
      data: data[0],
    }
  } catch (error) {
    return {
      success: false,
      message: error.message,
    }
  }
}

// module.exports = { getTeacherByIdService }
const updateStaffService = async (staffId, schoolId, updateData) => {
  try {
    const staff = await Staff.findOneAndUpdate(
      {
        _id: staffId,
        school_id: schoolId,
      },
      updateData,
      { new: true }
    ).populate('user_id', 'name email phone')
    //   .populate('roleId', 'name')

    if (!staff) {
      return {
        success: false,
        message: 'Staff not found',
      }
    }

    // Update staff if fields exist
    // if (Object.keys(staffUpdateData).length > 0) {
    //   await Staff.updateOne({ _id: staffId }, { $set: staffUpdateData })
    // }

    // Prepare user update
    const userUpdateData = {}

    if (updateData.name) userUpdateData.name = updateData.name
    if (updateData.workEmail) userUpdateData.email = updateData.workEmail
    if (updateData.workPhone) userUpdateData.phone = updateData.workPhone
    if (updateData.status) userUpdateData.status = updateData.status

    if (Object.keys(userUpdateData).length > 0) {
      const user = await userModel.findByIdAndUpdate(
        staff.user_id,
        { $set: userUpdateData },
        { new: true }
      )

      if (!user) {
        return {
          success: false,
          message: 'Associated user not found',
        }
      }
    }

    // Return updated staff
    const updatedStaff = await Staff.findById(staffId)
      .populate('user_id', 'name email phone status')
      .populate('roleId', 'name')

    return {
      success: true,
      message: 'Staff updated successfully',
      data: updatedStaff,
    }
  } catch (error) {
    return {
      success: false,
      message: error.message,
    }
  }
}
// // Delete Staff (Soft delete)
const deleteStaffService = async (staffId, schoolId) => {
  try {
    const staff = await Staff.findOneAndDelete({
      _id: staffId,
      school_id: schoolId,
    })

    if (!staff) {
      return {
        success: false,
        message: 'Staff not found',
      }
    }

    return {
      success: true,
      message: 'Staff deleted successfully',
    }
  } catch (error) {
    return {
      success: false,
      message: error.message,
    }
  }
}

// // Upload Staff Documents

// const uploadStaffDocumentService = async (
//   userId,
//   schoolId,
//   // userId,
//   // roleId,
//   files,
//   body
// ) => {
//   try {
//     const role = await userModel.findById(userId).populate('roleId', 'name')
//     console.log(role, 'user role in uploadStaffDocumentService')
//     if (!role) {
//       return {
//         success: false,
//         message: 'Invalid role',
//       }
//     }
//     let reference_type = role.roleId.name

// console.log(reference_type,userId,schoolId, 'reference type in uploadStaffDocumentService')
//     let documentRecord = await Document.findOne({
//       user_id: userId,

//       school_id: schoolId,
//     })

//     if (!documentRecord) {
//       documentRecord = new Document({
//         school_id: schoolId,
//         user_id: userId,
//         roleId: role.roleId._id,
//         // reference_id: staffId,
//         reference_type,
//         documents: {
//           certificates: [],
//         },
//       })
//     }

//     // Aadhar upload
//     if (files.aadhar_card) {
//       const result = await uploadToCloudinary(
//         files.aadhar_card[0].path,
//         'school_management/user_documents/aadhar'
//       )

//       documentRecord.documents.aadhar_card = {
//         file_url: result.secure_url,
//         public_id: result.public_id,
//       }
//     }

//     // PAN upload
//     if (files.pan_card) {
//       const result = await uploadToCloudinary(
//         files.pan_card[0].path,
//         'school_management/user_documents/pan'
//       )

//       documentRecord.documents.pan_card = {
//         file_url: result.secure_url,
//         public_id: result.public_id,
//       }
//     }

//     // Certificates upload
//     if (files.certificates) {
//       for (let i = 0; i < files.certificates.length; i++) {
//         const result = await uploadToCloudinary(
//           files.certificates[i].path,
//           'school_management/user_documents/certificates'
//         )

//         documentRecord.documents.certificates.push({
//           certificate_type: body.certificate_types?.[i] || 'certificate',
//           file_url: result.secure_url,
//           public_id: result.public_id,
//         })
//       }
//     }

//     await documentRecord.save()

//     return {
//       success: true,
//       message: 'Documents uploaded successfully',
//       data: documentRecord,
//     }
//   } catch (error) {
//     return {
//       success: false,
//       message: error.message,
//     }
//   }
// }
const uploadStaffDocumentService = async (userId, schoolId, files, body) => {
  try {
    // Get user role
    const user = await userModel.findById(userId).populate('roleId', 'name')

    if (!user) {
      return {
        success: false,
        message: 'User not found',
      }
    }

    const reference_type = user.roleId.name

    // Find existing document record
    let documentRecord = await Document.findOne({
      user_id: userId,
      school_id: schoolId,
    })

    // Create new record if not exist
    if (!documentRecord) {
      documentRecord = new Document({
        school_id: schoolId,
        user_id: userId,
        roleId: user.roleId._id,
        reference_type,
        documents: {
          certificates: [],
        },
      })
    }

    // ---------------- AADHAR UPLOAD ----------------
    if (files?.aadhar_card?.length > 0) {
      const result = await uploadToCloudinary(
        files.aadhar_card[0].path,
        'school_management/user_documents/aadhar'
      )

      documentRecord.documents.aadhar_card = {
        file_url: result.secure_url,
        public_id: result.public_id,
      }
    }

    // ---------------- PAN UPLOAD ----------------
    if (files?.pan_card?.length > 0) {
      const result = await uploadToCloudinary(
        files.pan_card[0].path,
        'school_management/user_documents/pan'
      )

      documentRecord.documents.pan_card = {
        file_url: result.secure_url,
        public_id: result.public_id,
      }
    }

    // ---------------- CERTIFICATES UPLOAD ----------------
    if (files?.certificates?.length > 0) {
      let certificateTypes = body.certificate_types

      // Normalize certificate_types to array
      if (certificateTypes && !Array.isArray(certificateTypes)) {
        certificateTypes = [certificateTypes]
      }

      // Ensure certificates array exists
      if (!documentRecord.documents.certificates) {
        documentRecord.documents.certificates = []
      }

      for (let i = 0; i < files.certificates.length; i++) {
        const result = await uploadToCloudinary(
          files.certificates[i].path,
          'school_management/user_documents/certificates'
        )

        documentRecord.documents.certificates.push({
          certificate_type: certificateTypes?.[i] || 'certificate',
          file_url: result.secure_url,
          public_id: result.public_id,
        })
      }
    }

    // Save document record
    await documentRecord.save()

    return {
      success: true,
      message: 'Documents uploaded successfully',
      data: documentRecord,
    }
  } catch (error) {
    return {
      success: false,
      message: error.message,
    }
  }
}
// // Get Staff by Employee ID
// const getStaffByEmployeeIdService = async (employeeId, schoolId) => {
//   try {
//     const staff = await Staff.findOne({
//       employee_id: employeeId,
//       school_id: schoolId,
//       is_deleted: false,
//     })
//       .populate('user_id', 'name email phone status')
//       .populate('role', 'name description')

//     if (!staff) {
//       return {
//         success: false,
//         message: 'Staff not found',
//       }
//     }

//     return {
//       success: true,
//       message: 'Staff fetched successfully',
//       data: staff,
//     }
//   } catch (error) {
//     return {
//       success: false,
//       message: error.message,
//     }
//   }
// }

// // Change Staff Password
// const changeStaffPasswordService = async (staffId, newPassword, schoolId) => {
//   try {
//     const staff = await Staff.findOne({
//       _id: staffId,
//       school_id: schoolId,
//       is_deleted: false,
//     })

//     if (!staff) {
//       return {
//         success: false,
//         message: 'Staff not found',
//       }
//     }

//     const user = await User.findById(staff.user_id)
//     if (!user) {
//       return {
//         success: false,
//         message: 'User not found',
//       }
//     }

//     user.password = await bcrypt.hash(newPassword, 12)
//     await user.save()

//     return {
//       success: true,
//       message: 'Password changed successfully',
//     }
//   } catch (error) {
//     return {
//       success: false,
//       message: error.message,
//     }
//   }
// }

// const getAllClasses = async (schoolId, { page, limit, name }) => {
//   const match = {
//     schoolId: new mongoose.Types.ObjectId(schoolId),
//   }

//   if (name) {
//     match.name = { $regex: name, $options: 'i' }
//   }

//   const skip = (page - 1) * limit

//   const pipeline = getAllClassesPipeline(match, skip, limit)

//   const classes = await classModel.aggregate(pipeline)

//   const total = await classModel.countDocuments(match)

//   return {
//     data: classes,
//     pagination: {
//       page,
//       limit,
//       totalPages: Math.ceil(total / limit),
//       totalItems: total,
//     },
//   }
// }


// const getAssignedClass = async ({ teacherId, schoolId }) => {
//   try {
//     const teacherObjectId = new mongoose.Types.ObjectId(teacherId);

//     const timetables = await Timetable.find({
//       schoolId: new mongoose.Types.ObjectId(schoolId),
//       $or: [
//         { 'entries.teacherId': teacherObjectId },
//         { 'entries.teacherId': teacherId }, // handle string case
//       ],
//     })
//       .populate('classId', '_id name')
//       .populate('sectionId', '_id name')
//       .lean();

//           console.log('Timetables found:', timetables) 


//     if (!timetables.length) {
//       return {
//         success: true,
//         message: 'No class assigned',
//         data: [],
//       };
//     }

//     const resultMap = new Map();

//     timetables.forEach((tt) => {
//       // ✅ prevent crash
//       if (!tt.classId || !tt.sectionId) return;

//       const classId = tt.classId._id?.toString();
//       const sectionId = tt.sectionId._id?.toString();

//       if (!classId || !sectionId) return;

//       // check if teacher exists in entries
//       const hasTeacher = (tt.entries || []).some(
//         (e) => e.teacherId?.toString() === teacherId.toString()
//       );

//       if (!hasTeacher) return;

//       const key = `${classId}-${sectionId}`;

//       // avoid duplicates
//       if (!resultMap.has(key)) {
//         resultMap.set(key, {
//           class: {
//             _id: tt.classId._id,
//             name: tt.classId.name,
//           },
//           section: {
//             _id: tt.sectionId._id,
//             name: tt.sectionId.name,
//           },
//         });
//       }
//     });

//     return {
//       success: true,
//       message: 'Assigned classes fetched successfully',
//       data: Array.from(resultMap.values()),
//     };
//   } catch (error) {
//     return {
//       success: false,
//       message: 'Failed to fetch assigned classes',
//       data: { error: error.message },
//     };
//   }
// };


// const getAllClasses = async (schoolId, { page, limit, name }, teacherId = null) => {
//   const match = {
//     schoolId: new mongoose.Types.ObjectId(schoolId),
//   }

//   if (name) {
//     match.name = { $regex: name, $options: 'i' }
//   }

//   const skip = (page - 1) * limit

//   const pipeline = getAllClassesPipeline(match, skip, limit, teacherId)

//   const classes = await classModel.aggregate(pipeline)

//   const total = classes.length // filtered count

//   return {
//     data: classes,
//     pagination: {
//       page,
//       limit,
//       totalPages: Math.ceil(total / limit),
//       totalItems: total,
//     },
//   }
// }

const getAllClasses = async (schoolId, teacherId, { page, limit, name }) => {
  const teacherObjectId = new mongoose.Types.ObjectId(teacherId)

  // ===============================
  // 🔥 STEP 1: GET CLASS IDS FROM TIMETABLE
  // ===============================
  const timetables = await Timetable.find({
    schoolId: new mongoose.Types.ObjectId(schoolId),
    'entries.teacherId': teacherObjectId,
  }).select('classId')

  const classIds = [...new Set(timetables.map(t => t.classId.toString()))]

  if (!classIds.length) {
    return {
      data: [],
      pagination: {
        page,
        limit,
        totalPages: 0,
        totalItems: 0,
      },
    }
  }

  // ===============================
  // 🔥 STEP 2: MATCH FILTER
  // ===============================
  const match = {
    schoolId: new mongoose.Types.ObjectId(schoolId),
    _id: { $in: classIds.map(id => new mongoose.Types.ObjectId(id)) },
  }

  if (name) {
    match.name = { $regex: name, $options: 'i' }
  }

  const skip = (page - 1) * limit

  const pipeline = getAllClassesPipeline(match, skip, limit, teacherId)

  const classes = await classModel.aggregate(pipeline)

  const total = await classModel.countDocuments(match)

  // ===============================
  // 🔥 STEP 3: GET TEACHER SUBJECTS (FROM STAFF)
  // ===============================
  const staff = await Staff.findOne({
    user_id: teacherObjectId,
    school_id: new mongoose.Types.ObjectId(schoolId),
    is_deleted: false,
  }).select('subjects')

  const teacherSubjectIds = new Set(
    (staff?.subjects || []).map(id => id.toString())
  )

  // ===============================
  // 🔥 STEP 4: FILTER SUBJECTS
  // ===============================
  const filteredClasses = classes.map(cls => {
    const filteredSubjects = cls.subjects.filter(sub =>
      teacherSubjectIds.has(sub._id.toString())
    )

    return {
      ...cls,
      subjects: filteredSubjects, // ✅ ONLY TEACHER SUBJECTS
    }
  })

  return {
    data: filteredClasses,
    pagination: {
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      totalItems: total,
    },
  }
}
const getAssignedClass = async ({ teacherId, schoolId }) => {
  try {
    const teacherObjectId = new mongoose.Types.ObjectId(teacherId);

    const timetables = await Timetable.find({
      schoolId: new mongoose.Types.ObjectId(schoolId),
      $or: [
        { 'entries.teacherId': teacherObjectId },
        { 'entries.teacherId': teacherId },
      ],
    })
      .populate('classId', '_id name')
      .populate('sectionId', '_id name')
      .lean();

    if (!timetables.length) {
      return {
        success: true,
        message: 'NO_CLASSES_ASSIGNED',
        data: [],
      };
    }

    const classMap = new Map();

    timetables.forEach((tt) => {
      if (!tt.classId) return;

      // check teacher exists
      const hasTeacher = (tt.entries || []).some(
        (e) => e.teacherId?.toString() === teacherId.toString()
      );

      if (!hasTeacher) return;

      const classId = tt.classId._id.toString();

      // create class if not exists
      if (!classMap.has(classId)) {
        classMap.set(classId, {
          class: {
            _id: tt.classId._id,
            name: tt.classId.name,
          },
          sections: [],
        });
      }

      // handle section
      if (tt.sectionId && tt.sectionId._id) {
        const sectionId = tt.sectionId._id.toString();

        const classData = classMap.get(classId);

        // strict duplicate check
        const alreadyExists = classData.sections.find(
          (s) => s._id.toString() === sectionId
        );

        if (!alreadyExists) {
          classData.sections.push({
            _id: tt.sectionId._id,
            name: tt.sectionId.name,
          });
        }
      }
    });

    return {
      success: true,
      message: 'ASSIGNED_CLASSES_FETCHED',
      data: Array.from(classMap.values()),
    };
  } catch (error) {
    return {
      success: false,
      message: 'FAILED_TO_FETCH_CLASSES',
      data: { error: error.message },
    };
  }
};

module.exports = {
  createStaffService,
  getAllStaffService,
  getStaffByIdService,
  updateStaffService,
  deleteStaffService,
  uploadStaffDocumentService,
  getAllClasses,
  getTeacherByIdService,
  getAssignedClass
  //   updateSalaryService,
  //   uploadDocumentsService,
  //   getStaffByEmployeeIdService,
  //   changeStaffPasswordService,
}
