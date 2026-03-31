const jwt = require("jsonwebtoken");

const User = require("../modules/user/user.model");
const Role = require("../modules/user/role.model");

// ─── Protect SuperAdmin routes ────────────────────────────────────────────────
const protectSuperAdmin = async (req, res, next) => {
  try {
    // 1. Check Authorization Header
    const authHeader = req.headers.authorization;
    console.log(authHeader, "--------authHeader");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Access token missing or malformed.",
      });
    }

    // 2. Extract Token
    const token = authHeader.split(" ")[1];

    // 3. Verify Token
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    } catch (err) {
      return res.status(401).json({
        success: false,
        message:
          err.name === "TokenExpiredError"
            ? "Access token expired."
            : "Invalid access token.",
      });
    }

    // 4. Find User
    const user = await User.findById(decoded.userId);
    console.log(user, "--------user");
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found.",
      });
    }

    // 5. Check Role (SUPER_ADMIN)
    const role = await Role.findOne({ userId: user._id });
    console.log(role, "--------role");
    if (!role || role.name !== "SUPER_ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Access denied. SuperAdmin only.",
      });
    }

    // 6. Attach user to request
    req.user = user;

    next();
  } catch (error) {
    console.error("protectSuperAdmin error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

module.exports = { protectSuperAdmin };
