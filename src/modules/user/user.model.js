const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    school_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "School",
      default: null, // NULL = super_admin
    },
    phone: {
      type: Number,
      required: true,
      unique: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: ["active", "inactive", "blocked"],
      default: "active",
    },

    accessToken: { type: String },
    refreshToken: { type: String },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

//  Unique email index
module.exports = mongoose.model("User", userSchema);
