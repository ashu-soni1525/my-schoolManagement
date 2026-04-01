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
       type: Number,
        required: true,
        min: 0,
  
    },
    // Documents
    documents: {
      aadhar_card: {
   
        file_url: String,
      },
      pan_card: {

        file_url: String,
      },
      certificates: [
        {
          certificate_type: String, // e.g., B.Ed, M.A, B.Tech
        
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
  
    contact: {
      personal_email: String,
      phone: String,

      address: String,
      city: String,
      state: String,

      country: String,
    },
    // Emergency Contact
  
    // Status
    status: {
      type: String,
      enum: ['active', 'inactive'],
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
