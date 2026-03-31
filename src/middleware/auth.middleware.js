const jwt = require('jsonwebtoken')

const SuperAdmin = require('../modules/user/user.model');
const userModel = require('../modules/user/user.model');
const roleModel = require('../modules/user/role.model');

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
      decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)
      console.log(decoded, 'decoded token')
    } catch (err) {
      const message =
        err.name === 'TokenExpiredError' ? 'Access token expired.' : 'Invalid access token.'
      return res.status(401).json({ success: false, message })
    }

    // 4. Find User
    const user = await userModel.findById(decoded.userId);
    console.log(user, "--------user");
    if (!user && user) {
      return res.status(401).json({
        success: false,
        message: "User not found.",
      });
    }

    // 5. Check Role (SUPER_ADMIN)
    const role = await roleModel.findOne({ userId: user._id });
    console.log(role, "--------role");
    if (!role || role.name !== "SUPER_ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Access denied. SuperAdmin only.",
      });
    }

    // const user = await SuperAdmin.findById(decoded.userId)

    // if (!user) {
    //   return res.status(401).json({
    //     success: false,
    //     message: 'SuperAdmin not found or account deactivated.',
    //   })
    // }
    // console.log(superAdmin,"wesdhux")
    req.user = user
    next()
  } catch (err) {
    next(err)
  }
};
// const protectAdmin = async (req, res, next) => {
//   try {
//     // 1. Check Authorization Header
//     const authHeader = req.headers.authorization;
//     console.log(authHeader, "--------authHeader");
//     if (!authHeader || !authHeader.startsWith("Bearer ")) {
//       return res.status(401).json({
//         success: false,
//         message: "Access token missing or malformed.",
//       });
//     }

//     // 2. Extract Token
//     const token = authHeader.split(" ")[1];

//     // 3. Verify Token
//     let decoded;
//     try {
//       decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)
//       console.log(decoded, 'decoded token')
//     } catch (err) {
//       const message =
//         err.name === 'TokenExpiredError' ? 'Access token expired.' : 'Invalid access token.'
//       return res.status(401).json({ success: false, message })
//     }

//     // 4. Find User
//     const user = await userModel.findById(decoded.userId);
//     console.log(user, "--------user");
//     if (!user) {
//       return res.status(401).json({
//         success: false,
//         message: "User not found.",
//       });
//     }

//     // 5. Check Role (SUPER_ADMIN)
//     const role = await roleModel.findOne({ userId: user._id });
//     console.log(role, "--------role");
//     if (!role || role.name !== "ADMIN") {
//       return res.status(403).json({
//         success: false,
//         message: "Access denied. SuperAdmin only.",
//       });
//     }

//     // const user = await SuperAdmin.findById(decoded.userId)

//     // if (!user) {
//     //   return res.status(401).json({
//     //     success: false,
//     //     message: 'SuperAdmin not found or account deactivated.',
//     //   })
//     // }
//     // console.log(superAdmin,"wesdhux")
//     req.user = user
//     next()
//   } catch (err) {
//     next(err)
//   }
// };
module.exports = { protectSuperAdmin }
