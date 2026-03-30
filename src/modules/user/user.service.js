const User = require("./user.model");
const Role = require("./role.model");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
module.exports ={
 loginSuperAdminService : async ({ email, password }) => {
  try {
    const user = await User.findOne({ email });

    if (!user) {
      return { success: false, message: "Invalid email" };
    }
    if (user.school_id !== null) {
      return { success: false, message: "Not a Super Admin" };
    }
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return { success: false, message: "Invalid password" };
    }

    // 4. Get role
    const role = await Role.findOne({ role_id: user._id });

    // 5. Generate token
    const token = jwt.sign(
      {
        userId: user._id,
        role: role?.name || "SUPER_ADMIN"
      },
      process.env.JWT_SECRET || "secret123",
      { expiresIn: "1d" }
    );

    return {
      success: true,
      message: "Login successful",
      data: {
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: role?.name || "SUPER_ADMIN"
        }
      }
    };

  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
}

}
