const roleModel = require('../user/role.model')
const userModel = require('../user/user.model')
const Staff = require('./staff.model')
// const User = require('../user/user.model')
// const Role = require('../rbac/role.model')
const bcrypt = require('bcrypt')

// Generate random password
const generatePassword = () => {
  const length = 12
  const charset =
    'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*'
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
  try {
    // Validate role exists
    const role = await roleModel.findById(staffData.role)
    if (!role) {
      return {
        success: false,
        message: 'Invalid role selected',
      }
    }
    
    // Generate automatic password
    const autoPassword = generatePassword()
    // const hashedPassword = await bcrypt.hash(autoPassword, 12)

    // Create User
    const userData = {
      school_id: schoolId,
      name: staffData.name,
      email: staffData.email,
      phone: staffData.phone,
      password: autoPassword,
      status: 'active',
    }

    const newUser = await userModel.create(userData)

    // Generate unique employee ID
    const employeeId = await generateEmployeeId(schoolId)

    // Create Staff record
    const newStaffData = {
      ...staffData,
      school_id: schoolId,
      user_id: newUser._id,
      employee_id: employeeId,
    }

    const newStaff = await Staff.create(newStaffData)

    // Populate references
    await newStaff.populate('user_id', 'name email phone status')
    await newStaff.populate('role', 'name description')

    return {
      success: true,
      message: 'Staff created successfully',
      data: {
        staff: newStaff,
        credentials: {
          email: newUser.email,
          password: autoPassword,
          note: 'Please change password on first login',
        },
      },
    }
  } catch (error) {
    return {
      success: false,
      message: error.message,
    }
  }
}

// Get all Staff
const getAllStaffService = async (schoolId, filters = {}) => {
  try {
    const query = {
      school_id: schoolId,
      is_deleted: false,
    }

    // Apply additional filters
    if (filters.status) {
      query.status = filters.status
    }
    if (filters.designation) {
      query.designation = filters.designation
    }
    if (filters.role) {
      query.role = filters.role
    }

    const staff = await Staff.find(query)
      .populate('user_id', 'name email phone status')
      .populate('role', 'name description')
      .sort({ createdAt: -1 })
      .lean()

    return {
      success: true,
      message: 'Staff fetched successfully',
      data: staff,
      count: staff.length,
    }
  } catch (error) {
    return {
      success: false,
      message: error.message,
    }
  }
}

// Get Staff by ID
const getStaffByIdService = async (staffId, schoolId) => {
  try {
    const staff = await Staff.findOne({
      _id: staffId,
      school_id: schoolId,
      is_deleted: false,
    })
      .populate('user_id', 'name email phone status')
      .populate('role', 'name description')

    if (!staff) {
      return {
        success: false,
        message: 'Staff not found',
      }
    }

    return {
      success: true,
      message: 'Staff fetched successfully',
      data: staff,
    }
  } catch (error) {
    return {
      success: false,
      message: error.message,
    }
  }
}

// Update Staff
const updateStaffService = async (staffId, updateData, schoolId) => {
  try {
    const staff = await Staff.findOne({
      _id: staffId,
      school_id: schoolId,
      is_deleted: false,
    })

    if (!staff) {
      return {
        success: false,
        message: 'Staff not found',
      }
    }

    // If role is being updated, validate it
    if (updateData.role) {
      const role = await Role.findById(updateData.role)
      if (!role) {
        return {
          success: false,
          message: 'Invalid role selected',
        }
      }
    }

    // Update staff record
    const updatedStaff = await Staff.findByIdAndUpdate(staffId, updateData, {
      new: true,
    })
      .populate('user_id', 'name email phone status')
      .populate('role', 'name description')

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

// Delete Staff (Soft delete)
const deleteStaffService = async (staffId, schoolId) => {
  try {
    const staff = await Staff.findOne({
      _id: staffId,
      school_id: schoolId,
    })

    if (!staff) {
      return {
        success: false,
        message: 'Staff not found',
      }
    }

    // Soft delete staff
    staff.is_deleted = true
    staff.status = 'inactive'
    await staff.save()

    // Optionally soft delete user
    await User.findByIdAndUpdate(staff.user_id, { status: 'inactive' })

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

// Update Staff Salary
const updateSalaryService = async (staffId, salaryData, schoolId) => {
  try {
    const staff = await Staff.findOne({
      _id: staffId,
      school_id: schoolId,
      is_deleted: false,
    })

    if (!staff) {
      return {
        success: false,
        message: 'Staff not found',
      }
    }

    staff.salary = {
      ...staff.salary,
      ...salaryData,
      effective_from: salaryData.effective_from || new Date(),
    }

    await staff.save()

    return {
      success: true,
      message: 'Salary updated successfully',
      data: staff,
    }
  } catch (error) {
    return {
      success: false,
      message: error.message,
    }
  }
}

// Upload Staff Documents
const uploadDocumentsService = async (staffId, documentData, schoolId) => {
  try {
    const staff = await Staff.findOne({
      _id: staffId,
      school_id: schoolId,
      is_deleted: false,
    })

    if (!staff) {
      return {
        success: false,
        message: 'Staff not found',
      }
    }

    // Update documents based on type
    if (documentData.type === 'aadhar_card') {
      staff.documents.aadhar_card = documentData.document
    } else if (documentData.type === 'pan_card') {
      staff.documents.pan_card = documentData.document
    } else if (documentData.type === 'certificate') {
      staff.documents.certificates.push(documentData.certificate)
    } else if (documentData.type === 'other') {
      staff.documents.other_documents.push(documentData.document)
    }

    await staff.save()

    return {
      success: true,
      message: 'Document uploaded successfully',
      data: staff,
    }
  } catch (error) {
    return {
      success: false,
      message: error.message,
    }
  }
}

// Get Staff by Employee ID
const getStaffByEmployeeIdService = async (employeeId, schoolId) => {
  try {
    const staff = await Staff.findOne({
      employee_id: employeeId,
      school_id: schoolId,
      is_deleted: false,
    })
      .populate('user_id', 'name email phone status')
      .populate('role', 'name description')

    if (!staff) {
      return {
        success: false,
        message: 'Staff not found',
      }
    }

    return {
      success: true,
      message: 'Staff fetched successfully',
      data: staff,
    }
  } catch (error) {
    return {
      success: false,
      message: error.message,
    }
  }
}

// Change Staff Password
const changeStaffPasswordService = async (staffId, newPassword, schoolId) => {
  try {
    const staff = await Staff.findOne({
      _id: staffId,
      school_id: schoolId,
      is_deleted: false,
    })

    if (!staff) {
      return {
        success: false,
        message: 'Staff not found',
      }
    }

    const user = await User.findById(staff.user_id)
    if (!user) {
      return {
        success: false,
        message: 'User not found',
      }
    }

    user.password = await bcrypt.hash(newPassword, 12)
    await user.save()

    return {
      success: true,
      message: 'Password changed successfully',
    }
  } catch (error) {
    return {
      success: false,
      message: error.message,
    }
  }
}

module.exports = {
  createStaffService,
  getAllStaffService,
  getStaffByIdService,
  updateStaffService,
  deleteStaffService,
  updateSalaryService,
  uploadDocumentsService,
  getStaffByEmployeeIdService,
  changeStaffPasswordService,
}
