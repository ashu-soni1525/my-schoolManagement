const Joi = require('joi')

// Create Staff Validation
const createStaffValidation = Joi.object({
  name: Joi.string().trim().required().messages({
    'string.empty': 'Name is required',
    'any.required': 'Name is required',
  }),
  email: Joi.string().email().lowercase().trim().required().messages({
    'string.email': 'Invalid email format',
    'any.required': 'Email is required',
  }),
  phone: Joi.number().required().messages({
    'number.base': 'Phone must be a number',
    'any.required': 'Phone is required',
  }),
  designation: Joi.string()
    .valid(
      'Principal',
      'Vice Principal',
      'Teacher',
      'Administrative Staff',
      'Support Staff',
      'Librarian',
      'Lab Technician',
      'Counselor'
    )
    .required()
    .messages({
      'any.only': 'Invalid designation selected',
      'any.required': 'Designation is required',
    }),
  date_of_joining: Joi.date().required().messages({
    'any.required': 'Date of joining is required',
  }),
  department: Joi.string().trim().optional(),
  qualification: Joi.string().trim().optional(),
  experience: Joi.number().min(0).optional(),
  role: Joi.string().required().messages({
    'any.required': 'Role is required',
  }),
  salary: Joi.object({
    base_salary: Joi.number().min(0).required().messages({
      'number.min': 'Base salary must be greater than 0',
      'any.required': 'Base salary is required',
    }),
    currency: Joi.string().optional(),
    effective_from: Joi.date().optional(),
    allowances: Joi.object({
      dearness_allowance: Joi.number().optional(),
      house_rent_allowance: Joi.number().optional(),
      medical_allowance: Joi.number().optional(),
      other_allowances: Joi.array().optional(),
    }).optional(),
    deductions: Joi.object({
      provident_fund: Joi.number().optional(),
      income_tax: Joi.number().optional(),
      insurance: Joi.number().optional(),
      other_deductions: Joi.array().optional(),
    }).optional(),
  }).required(),
  contact: Joi.object({
    personal_email: Joi.string().email().optional(),
    phone: Joi.string().optional(),
    alternate_phone: Joi.string().optional(),
    address: Joi.string().optional(),
    city: Joi.string().optional(),
    state: Joi.string().optional(),
    postal_code: Joi.string().optional(),
    country: Joi.string().optional(),
  }).optional(),
  bank_details: Joi.object({
    account_holder_name: Joi.string().optional(),
    account_number: Joi.string().optional(),
    bank_name: Joi.string().optional(),
    branch_name: Joi.string().optional(),
    ifsc_code: Joi.string().optional(),
  }).optional(),
  emergency_contact: Joi.object({
    name: Joi.string().optional(),
    relation: Joi.string().optional(),
    phone: Joi.string().optional(),
    address: Joi.string().optional(),
  }).optional(),
})

// Update Staff Validation
const updateStaffValidation = Joi.object({
  name: Joi.string().trim().optional(),
  email: Joi.string().email().lowercase().trim().optional(),
  phone: Joi.number().optional(),
  designation: Joi.string()
    .valid(
      'Principal',
      'Vice Principal',
      'Teacher',
      'Administrative Staff',
      'Support Staff',
      'Librarian',
      'Lab Technician',
      'Counselor'
    )
    .optional(),
  date_of_joining: Joi.date().optional(),
  department: Joi.string().trim().optional(),
  qualification: Joi.string().trim().optional(),
  experience: Joi.number().min(0).optional(),
  role: Joi.string().optional(),
  status: Joi.string().valid('active', 'inactive', 'on_leave', 'terminated').optional(),
  contact: Joi.object({
    personal_email: Joi.string().email().optional(),
    phone: Joi.string().optional(),
    alternate_phone: Joi.string().optional(),
    address: Joi.string().optional(),
    city: Joi.string().optional(),
    state: Joi.string().optional(),
    postal_code: Joi.string().optional(),
    country: Joi.string().optional(),
  }).optional(),
  bank_details: Joi.object({
    account_holder_name: Joi.string().optional(),
    account_number: Joi.string().optional(),
    bank_name: Joi.string().optional(),
    branch_name: Joi.string().optional(),
    ifsc_code: Joi.string().optional(),
  }).optional(),
  emergency_contact: Joi.object({
    name: Joi.string().optional(),
    relation: Joi.string().optional(),
    phone: Joi.string().optional(),
    address: Joi.string().optional(),
  }).optional(),
}).min(1)

// Update Salary Validation
const updateSalaryValidation = Joi.object({
  base_salary: Joi.number().min(0).required().messages({
    'number.min': 'Base salary must be greater than 0',
    'any.required': 'Base salary is required',
  }),
  effective_from: Joi.date().optional(),
  allowances: Joi.object({
    dearness_allowance: Joi.number().optional(),
    house_rent_allowance: Joi.number().optional(),
    medical_allowance: Joi.number().optional(),
    other_allowances: Joi.array().optional(),
  }).optional(),
  deductions: Joi.object({
    provident_fund: Joi.number().optional(),
    income_tax: Joi.number().optional(),
    insurance: Joi.number().optional(),
    other_deductions: Joi.array().optional(),
  }).optional(),
})

// Upload Documents Validation
const uploadDocumentsValidation = Joi.object({
  type: Joi.string()
    .valid('aadhar_card', 'pan_card', 'certificate', 'other')
    .required()
    .messages({
      'any.only': 'Invalid document type',
      'any.required': 'Document type is required',
    }),
  document: Joi.when('type', {
    is: Joi.string().valid('aadhar_card', 'pan_card', 'other'),
    then: Joi.object({
      number: Joi.string().optional(),
      verified: Joi.boolean().optional(),
      file_url: Joi.string().uri().required(),
      document_name: Joi.string().optional(),
    }).required(),
    otherwise: Joi.forbidden(),
  }),
  certificate: Joi.when('type', {
    is: 'certificate',
    then: Joi.object({
      certificate_type: Joi.string().required(),
      issued_by: Joi.string().required(),
      issue_date: Joi.date().required(),
      file_url: Joi.string().uri().required(),
    }).required(),
    otherwise: Joi.forbidden(),
  }),
})

// Change Password Validation
const changePasswordValidation = Joi.object({
  newPassword: Joi.string()
    .min(8)
    .pattern(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/
    )
    .required()
    .messages({
      'string.min': 'Password must be at least 8 characters long',
      'string.pattern.base':
        'Password must contain uppercase, lowercase, number, and special character',
      'any.required': 'New password is required',
    }),
})

module.exports = {
  createStaffValidation,
  updateStaffValidation,
  updateSalaryValidation,
  uploadDocumentsValidation,
  changePasswordValidation,
}
