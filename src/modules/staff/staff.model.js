const mongoose = require('mongoose')

const staffSchema = new mongoose.Schema(
  {
    school_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
    },
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    employee_id: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },
    designation: {
      type: String,
      required: true,
      trim: true,
      enum: [
        'Principal',
        'Vice Principal',
        'Teacher',
        'Administrative Staff',
        'Support Staff',
        'Librarian',
        'Lab Technician',
        'Counselor',
      ],
    },
    date_of_joining: {
      type: Date,
      required: true,
    },
    department: {
      type: String,
      trim: true,
    },
    qualification: {
      type: String,
      trim: true,
    },
    experience: {
      type: Number,
      default: 0,
    },
    // Salary Management
    salary: {
      base_salary: {
        type: Number,
        required: true,
        min: 0,
      },
      currency: {
        type: String,
        default: 'INR',
      },
      effective_from: {
        type: Date,
        required: true,
      },
      allowances: {
        dearness_allowance: { type: Number, default: 0 },
        house_rent_allowance: { type: Number, default: 0 },
        medical_allowance: { type: Number, default: 0 },
        other_allowances: [
          {
            name: String,
            amount: Number,
          },
        ],
      },
      deductions: {
        provident_fund: { type: Number, default: 0 },
        income_tax: { type: Number, default: 0 },
        insurance: { type: Number, default: 0 },
        other_deductions: [
          {
            name: String,
            amount: Number,
          },
        ],
      },
    },
    // Documents
    documents: {
      aadhar_card: {
        // number: { type: String, trim: true },
        // verified: { type: Boolean, default: false },
        file_url: String,
      },
      pan_card: {
        // number: { type: String, trim: true },
        // verified: { type: Boolean, default: false },
        file_url: String,
      },
      certificates: [
        {
          certificate_type: String, // e.g., B.Ed, M.A, B.Tech
          issued_by: String,
          issue_date: Date,
          file_url: String,
        },
      ],
      other_documents: [
        {
          document_name: String,
          file_url: String,
          uploaded_at: { type: Date, default: Date.now },
        },
      ],
    },
    // Role
    role: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role',
      required: true,
    },
    // Bank Details
    // bank_details: {
    //   account_holder_name: String,
    //   account_number: String,
    //   bank_name: String,
    //   branch_name: String,
    //   ifsc_code: String,
    // },
    // Contact Information
    contact: {
      personal_email: String,
      phone: String,
    
      address: String,
      city: String,
      state: String,
    
      country: String,
    },
    // Emergency Contact
    emergency_contact: {
      name: String,
      relation: String,
      phone: String,
      address: String,
    },
    // Status
    status: {
      type: String,
      enum: ['active', 'inactive', 'on_leave', 'terminated'],
      default: 'active',
    },
    is_deleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
)

// Index for efficient queries
staffSchema.index({ school_id: 1, status: 1 })
staffSchema.index({ user_id: 1 })
staffSchema.index({ employee_id: 1 })

module.exports = mongoose.model('Staff', staffSchema)
