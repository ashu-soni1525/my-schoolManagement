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
} = require('./staff.service')

// Create Staff
const createStaff = async (req, res) => {
  try {
    const { name, email, phone, designation, date_of_joining, salary, role } =
      req.body
    const schoolId = req.user.school_id // Assuming middleware sets this

    if (!name || !email || !phone || !designation || !salary || !role) {
      return res.status(400).json({
        success: false,
        message: 'Required fields are missing',
      })
    }
console.log(req.body, '--------request body',schoolId, '-------school id')
    const result = await createStaffService(req.body, schoolId)

    if (!result.success) {
      return res.status(400).json(result)
    }

    return res.status(201).json(result)
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// Get all Staff
const getAllStaff = async (req, res) => {
  try {
    const schoolId = req.school_id
    const { status, designation, role } = req.query

    const filters = {}
    if (status) filters.status = status
    if (designation) filters.designation = designation
    if (role) filters.role = role

    const result = await getAllStaffService(schoolId, filters)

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

// Get Staff by ID
const getStaffById = async (req, res) => {
  try {
    const { staffId } = req.params
    const schoolId = req.school_id

    if (!staffId) {
      return res.status(400).json({
        success: false,
        message: 'Staff ID is required',
      })
    }

    const result = await getStaffByIdService(staffId, schoolId)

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

// Update Staff
const updateStaff = async (req, res) => {
  try {
    const { staffId } = req.params
    const schoolId = req.school_id

    if (!staffId) {
      return res.status(400).json({
        success: false,
        message: 'Staff ID is required',
      })
    }

    const result = await updateStaffService(staffId, req.body, schoolId)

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

// Delete Staff
const deleteStaff = async (req, res) => {
  try {
    const { staffId } = req.params
    const schoolId = req.school_id

    if (!staffId) {
      return res.status(400).json({
        success: false,
        message: 'Staff ID is required',
      })
    }

    const result = await deleteStaffService(staffId, schoolId)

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

// Update Salary
const updateSalary = async (req, res) => {
  try {
    const { staffId } = req.params
    const schoolId = req.school_id
    const { base_salary, effective_from, allowances, deductions } = req.body

    if (!staffId) {
      return res.status(400).json({
        success: false,
        message: 'Staff ID is required',
      })
    }

    if (!base_salary) {
      return res.status(400).json({
        success: false,
        message: 'Base salary is required',
      })
    }

    const salaryData = {
      base_salary,
      effective_from: effective_from || new Date(),
      allowances: allowances || {},
      deductions: deductions || {},
    }

    const result = await updateSalaryService(staffId, salaryData, schoolId)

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

// Upload Documents
const uploadDocuments = async (req, res) => {
  try {
    const { staffId } = req.params
    const schoolId = req.school_id
    const { type, document, certificate } = req.body

    if (!staffId) {
      return res.status(400).json({
        success: false,
        message: 'Staff ID is required',
      })
    }

    if (!type) {
      return res.status(400).json({
        success: false,
        message: 'Document type is required',
      })
    }

    const documentData = { type }
    if (type === 'certificate') {
      documentData.certificate = certificate
    } else {
      documentData.document = document
    }

    const result = await uploadDocumentsService(staffId, documentData, schoolId)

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

// Get Staff by Employee ID
const getStaffByEmployeeId = async (req, res) => {
  try {
    const { employeeId } = req.params
    const schoolId = req.school_id

    if (!employeeId) {
      return res.status(400).json({
        success: false,
        message: 'Employee ID is required',
      })
    }

    const result = await getStaffByEmployeeIdService(employeeId, schoolId)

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

// Change Password
const changePassword = async (req, res) => {
  try {
    const { staffId } = req.params
    const schoolId = req.school_id
    const { newPassword } = req.body

    if (!staffId) {
      return res.status(400).json({
        success: false,
        message: 'Staff ID is required',
      })
    }

    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long',
      })
    }

    const result = await changeStaffPasswordService(staffId, newPassword, schoolId)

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

module.exports = {
  createStaff,
  getAllStaff,
  getStaffById,
  updateStaff,
  deleteStaff,
  updateSalary,
  uploadDocuments,
  getStaffByEmployeeId,
  changePassword,
}
