const fs = require('fs/promises')
const os = require('os')
const path = require('path')
const { default: mongoose } = require('mongoose')
const asyncHandler = require('../../utils/asyncHandler')
const { AppError } = require('../../utils/AppError')
const {
  generateTeacherSalaryService,
  getStaffSalaryHistoryService,
  getStaffSalaryInvoiceDataService,
  saveStaffSalaryInvoiceService,
} = require('./salary.service')
const { buildStaffSalaryInvoicePdf } = require('./salary.invoice')
const { uploadToCloudinary } = require('../../utils/cloudinary/upload')

const {
  createStaffService,
  getAllStaffService,
  getStaffByIdService,
  updateStaffService,
  deleteStaffService,
  updateSalaryService,
  uploadDocumentsService,
  getStaffByEmployeeIdService,
  changeStaffPasswordService,
  uploadStaffDocumentService,
  getAllClasses,
  getTeacherByIdService,
  getTeacherSubmission,
  getAssignedClass,
} = require('./staff.service')

// Create Staff

const createStaff = async (req, res) => {
  try {
    const { name, workEmail, workPhone, designation, date_of_joining, salary, roleId, subjects } =
      req.body

    const schoolId = req.user.school_id

    if (
      !name ||
      !workEmail ||
      !workPhone ||
      !designation ||
      !salary ||
      !roleId ||
      !date_of_joining
    ) {
      return res.status(400).send({
        success: false,
        message:
          'Name, work email, work phone, designation, date of joining, salary and role are required',
      })
    }

    const result = await createStaffService(req.body, schoolId)

    if (!result.success) {
      return res.status(400).send({
        success: false,
        message: result.message || 'Failed to create staff',
      })
    }

    return res.status(201).send(result)
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: error.message || 'Something went wrong',
    })
  }
}
// Get all Staff
const getAllStaff = async (req, res) => {
  try {
    const schoolId = req.user.school_id

    const { page, limit, search, status } = req.query

    const result = await getAllStaffService({
      schoolId,
      page,
      limit,
      search,
      status,
    })

    if (!result.success) {
      return res.status(404).send({
        success: false,
        message: 'No staff found',
      })
    }

    return res.status(200).send(result)
  } catch (error) {
    return res.status(500).send({
      success: false,
      message: error.message || 'Something went wrong',
    })
  }
}

// // Get Staff by ID
const getStaffById = async (req, res) => {
  try {
    const staffId = req.params.staffId
    const schoolId = req.user.school_id

    const result = await getStaffByIdService(staffId, schoolId)
    if (!result.success) {
      return res.status(404).send({
        success: false,
        message: 'Staff not found',
      })
    }

    return res.status(200).send(result)
  } catch (error) {
    return res.status(404).send({
      success: false,
      message: error.message || 'Staff not found',
    })
  }
}
const getTeacherById = async (req, res) => {
  try {
    // console.log(req.user, 'req.user in getTeacherById controller')
    const teacherId = req.user.id
    const schoolId = req.user.school_id

    const result = await getTeacherByIdService(teacherId, schoolId)
    if (!result.success) {
      return res.status(404).send({
        success: false,
        message: 'Staff not found',
      })
    }

    return res.status(200).send(result)
  } catch (error) {
    return res.status(404).send({
      success: false,
      message: error.message || 'Staff not found',
    })
  }
}
// // Update Staff
const updateStaff = async (req, res) => {
  try {
    const staffId = req.params.staffId
    const schoolId = req.user.school_id
    const result = await updateStaffService(staffId, schoolId, req.body)

    if (!result.success) {
      return res.status(400).json(result)
    }

    return res.status(200).json(result)
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// // Delete Staff
const deleteStaff = async (req, res) => {
  try {
    const staffId = req.params.staffId
    const schoolId = req.user.school_id

    const result = await deleteStaffService(staffId, schoolId)

    if (!result.success) {
      return res.status(404).json(result)
    }

    return res.status(200).json(result)
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// // Update Salary
// const updateSalary = async (req, res) => {
//   try {
//     const { staffId } = req.params
//     const schoolId = req.school_id
//     const { base_salary, effective_from, allowances, deductions } = req.body

//     if (!staffId) {
//       return res.status(400).json({
//         success: false,
//         message: 'Staff ID is required',
//       })
//     }

//     if (!base_salary) {
//       return res.status(400).json({
//         success: false,
//         message: 'Base salary is required',
//       })
//     }

//     const salaryData = {
//       base_salary,
//       effective_from: effective_from || new Date(),
//       allowances: allowances || {},
//       deductions: deductions || {},
//     }

//     const result = await updateSalaryService(staffId, salaryData, schoolId)

//     if (!result.success) {
//       return res.status(400).json(result)
//     }

//     return res.status(200).json(result)
//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: error.message,
//     })
//   }
// }

// // Upload Documents
// const { uploadToCloudinary } = require('../utils/cloudinary')
const uploadStaffDocument = async (req, res) => {
  try {
    const userId = req.params.userId
    const schoolId = req.user.school_id
    // const adminId = req.user._id
    // const roleId = req.user.roleId

    const result = await uploadStaffDocumentService(
      userId,
      schoolId,
      // adminId,
      // roleId,
      req.files,
      req.body
    )

    if (!result.success) {
      return res.status(400).json(result)
    }

    return res.status(200).json(result)
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}
// const getAllClassesController = asyncHandler(async (req, res) => {
//   const schoolId = req.user.school_id
//    const teacherId = req.user.id
//    console.log('Teacher ID from token in getAllClassesController:', teacherId)
//   const page = parseInt(req.query.page) || 1
//   const limit = parseInt(req.query.limit) || 10
//   const name = req.query.name || ''
//   if (!mongoose.Types.ObjectId.isValid(schoolId)) {
//     throw new AppError(422, 'Invalid school Id')
//   }
//   const response = await getAllClasses(schoolId, { page, limit, name,teacherId })

//   res.status(200).json({
//     success: true,
//     message: 'Classes fetched successfully',
//     results: response.data,
//     pagination: response.pagination,
//   })
// })
const getAllClassesController = asyncHandler(async (req, res) => {
  const schoolId = req.user.school_id
  const teacherId = req.user.id // ✅ ADD THIS
  console.log('Teacher ID from token in getAllClassesController:', teacherId) // ✅ DEBUG LOG
  const page = parseInt(req.query.page) || 1
  const limit = parseInt(req.query.limit) || 10
  const name = req.query.name || ''

  if (!mongoose.Types.ObjectId.isValid(schoolId)) {
    throw new AppError(422, 'Invalid school Id')
  }

  const response = await getAllClasses(schoolId, teacherId, { page, limit, name })

  res.status(200).json({
    success: true,
    message: 'Classes fetched successfully',
    results: response.data,
    pagination: response.pagination,
  })
})
const generateStaffSalary = asyncHandler(async (req, res) => {
  const result = await generateTeacherSalaryService({
    schoolId: req.user.school_id,
    staffId: req.params.staffId,
    month: req.body.month,
    year: req.body.year,
    generatedBy: req.user._id,
  })

  const statusCode = result.regenerated ? 200 : 201

  res.status(statusCode).json({
    status: statusCode,
    message: result.regenerated
      ? 'Salary regenerated successfully'
      : 'Salary generated successfully',
    data: result.salary,
  })
})

const getStaffSalaries = asyncHandler(async (req, res) => {
  const result = await getStaffSalaryHistoryService({
    schoolId: req.user.school_id,
    staffId: req.params.staffId,
  })

  res.status(200).json({
    status: 200,
    message: 'Staff salaries fetched successfully',
    data: result,
  })
})

const sanitizeFilePart = (value) =>
  String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'invoice'

const getStaffSalaryInvoice = asyncHandler(async (req, res) => {
  const invoiceData = await getStaffSalaryInvoiceDataService({
    schoolId: req.user.school_id,
    staffId: req.params.staffId,
    salaryId: req.params.salaryId,
  })

  const pdfBuffer = await buildStaffSalaryInvoicePdf(invoiceData)
  const monthValue = String(invoiceData.salary.month).padStart(2, '0')
  const fileName = `salary-invoice-${sanitizeFilePart(
    invoiceData.staff.employee_id || invoiceData.staff.user?.name || req.params.staffId
  )}-${invoiceData.salary.year}-${monthValue}.pdf`
  const tempFilePath = path.join(os.tmpdir(), `${Date.now()}-${fileName}`)

  let uploadedInvoice
  try {
    await fs.writeFile(tempFilePath, pdfBuffer)
    uploadedInvoice = await uploadToCloudinary(
      tempFilePath,
      `school_management/staff_salary_invoices/${req.user.school_id}`
    )
  } finally {
    await fs.unlink(tempFilePath).catch(() => {})
  }

  const updatedSalary = await saveStaffSalaryInvoiceService({
    schoolId: req.user.school_id,
    staffId: req.params.staffId,
    salaryId: req.params.salaryId,
    invoice: {
      file_url: uploadedInvoice.secure_url,
      public_id: uploadedInvoice.public_id,
      file_name: fileName,
      uploaded_at: new Date(),
    },
  })

  return res.status(200).json({
    status: 200,
    message: 'Salary invoice uploaded successfully',
    data: {
      invoice: updatedSalary.invoice,
      salary: updatedSalary,
    },
  })
})
// // Get Staff by Employee ID
// const getStaffByEmployeeId = async (req, res) => {
//   try {
//     const { employeeId } = req.params
//     const schoolId = req.school_id

//     if (!employeeId) {
//       return res.status(400).json({
//         success: false,
//         message: 'Employee ID is required',
//       })
//     }

//     const result = await getStaffByEmployeeIdService(employeeId, schoolId)

//     if (!result.success) {
//       return res.status(404).json(result)
//     }

//     return res.status(200).json(result)
//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: error.message,
//     })
//   }
// }

// // Change Password
// const changePassword = async (req, res) => {
//   try {
//     const { staffId } = req.params
//     const schoolId = req.school_id
//     const { newPassword } = req.body

//     if (!staffId) {
//       return res.status(400).json({
//         success: false,
//         message: 'Staff ID is required',
//       })
//     }

//     if (!newPassword || newPassword.length < 8) {
//       return res.status(400).json({
//         success: false,
//         message: 'Password must be at least 8 characters long',
//       })
//     }

//     const result = await changeStaffPasswordService(staffId, newPassword, schoolId)

//     if (!result.success) {
//       return res.status(400).json(result)
//     }

//     return res.status(200).json(result)
//   } catch (error) {
//     return res.status(500).json({
//       success: false,
//       message: error.message,
//     })
//   }}
const getTeacherSubmissions = asyncHandler(async (req, res) => {
  const teacherId = req.user.id
  console.log('Teacher ID from token:', teacherId)
  const schoolId = req.user.school_id

  const { assignmentId, classId, sectionId } = req.query

  const result = await getTeacherSubmission({
    teacherId,
    schoolId,
    assignmentId,
    classId,
    sectionId,
  })

  res.status(200).json(result)
})

const getAssignedClasses = asyncHandler(async (req, res) => {
  const teacherId = req.user.id
  console.log('Teacher ID from token:', teacherId)
  const schoolId = req.user.school_id
  console.log('School ID from token:', schoolId)

  const result = await getAssignedClass({
    teacherId,
    schoolId,
  })

  res.status(200).json(result)
})
module.exports = {
  createStaff,
  getAllStaff,
  getStaffById,
  updateStaff,
  deleteStaff,
  uploadStaffDocument,
  getAllClassesController,
  getTeacherById,
  generateStaffSalary,
  getStaffSalaries,
  getStaffSalaryInvoice,
  getTeacherSubmissions,
  getAssignedClasses,
}
