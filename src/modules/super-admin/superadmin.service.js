const crypto = require("crypto");
const SchoolModel = require("../../modules/super-admin/school.model");
const AdminModel = require("../../modules/super-admin/admin.model");
const userModel = require("../user/user.model");
const roleModel = require("../user/role.model");

const generateTempPassword = () => {
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `Sms@${rand}`;
};

const schoolService = {
  registerSchool: async ({
    name,
    email,
    phone,
    address,
    adminName,
    adminEmail,
    adminPhone,
    superAdminId,
  }) => {
    // Check duplicate school
    const existingSchool = await SchoolModel.findOne({
      $or: [{ email }, { phone }],
    });

    if (existingSchool) {
      const err = new Error("SCHOOL_ALREADY_EXISTS");
      err.statusCode = 409;
      throw err;
    }

    // Create school
    const school = await SchoolModel.create({
      name,
      email,
      phone,
      address,
      isActive: true,
      registeredBy: superAdminId,
    });

    // Check duplicate admin
    const existingAdmin = await userModel.findOne({
      $or: [{ email: adminEmail }, { phone: adminPhone }],
    });

    if (existingAdmin) {
      await SchoolModel.findByIdAndDelete(school._id);

      const err = new Error("ADMIN_EMAIL_ALREADY_EXISTS");
      err.statusCode = 409;
      throw err;
    }

    const tempPassword = generateTempPassword();

    const admin = await AdminModel.create({
      schoolId: school._id,
      name: adminName,
      email: adminEmail,
      phone: adminPhone || null,
      password: tempPassword,
      // role: "admin",
      isActive: true,
    });
    if (!admin) {
      // await SchoolModel.findByIdAndDelete(school._id)

      const err = new Error("ADMIN_CREATION_FAILED");
      err.statusCode = 500;
      throw err;
    }
    await roleModel.create({
      school_id: school._id,
      userId: admin._id,
      name: "ADMIN",
    });
    return {
      school,
      admin: {
        id: admin._id,
        email: admin.email,
        tempPassword,
      },
    };
  },

  // ─── Get All Schools ─────────────────────────────
  getAllSchools: async ({ page = 1, limit = 20, search = "", isActive }) => {
    const query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    if (typeof isActive === "boolean") query.isActive = isActive;

    const skip = (page - 1) * limit;

    const total = await SchoolModel.countDocuments(query);

    const schools = await SchoolModel.find(query)
      .populate("registeredBy", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    return {
      schools,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  // ─── Get School By ID ─────────────────────────────
  getSchoolById: async (id) => {
    const school = await SchoolModel.findById(id).populate(
      "registeredBy",
      "name email",
    );

    if (!school) {
      const err = new Error("SCHOOL_NOT_FOUND");
      err.statusCode = 404;
      throw err;
    }

    return school;
  },

  // ─── Toggle Status ─────────────────────────────
  toggleSchoolStatus: async (id, isActive) => {
    const school = await SchoolModel.findByIdAndUpdate(
      id,
      { isActive },
      { new: true },
    );
    await AdminModel.findOneAndUpdate(
      { schoolId: id },
      { isActive },
      { new: true },
    );
    if (!school) {
      const err = new Error("SCHOOL_NOT_FOUND");
      err.statusCode = 404;
      throw err;
    }

    return school;
  },
};

module.exports = schoolService;
