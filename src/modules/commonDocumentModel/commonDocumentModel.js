const mongoose = require('mongoose')

const documentSchema = new mongoose.Schema(
  {
    school_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
      index: true,
    },

    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    roleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role',
      required: true,
    },

    // reference_id: {
    //   type: mongoose.Schema.Types.ObjectId,
    //   required: true,
    //   // staffId
    // },

    reference_type: {
      type: String,
      // enum: ['staff'],
      default: 'staff',
    },

    documents: {
      aadhar_card: {
        file_url: String,
        public_id: String,
      },

      pan_card: {
        file_url: String,
        public_id: String,
      },

      certificates: [
        {
          certificate_type: String,
          file_url: String,
          public_id: String,
        },
      ],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
)

module.exports = mongoose.model('Document', documentSchema)
