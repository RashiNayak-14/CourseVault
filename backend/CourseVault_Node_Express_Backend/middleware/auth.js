
const jwt = require("jsonwebtoken");
const User = require("../models/User");

async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ")
      ? header.slice(7)
      : null;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Please sign in first."
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findOne({
      _id: decoded.userId,
      is_active: true
    }).populate("university_id", "name");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Account not found or inactive."
      });
    }

    req.user = {
      id: user._id.toString(),
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      university_id: user.university_id._id.toString(),
      university: user.university_id.name
    };

    next();

  } catch (err) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired login token."
    });
  }
}

function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to perform this action."
      });
    }

    next();
  };
}

module.exports = { authenticate, allowRoles };
