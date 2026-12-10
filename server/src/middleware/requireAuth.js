const User = require("../models/User");
const { verifyAuthToken } = require("../utils/jwt");

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim();

      if (!token) {
        return res.status(401).json({
          message: "Please login first"
        });
      }

      let decoded;
      try {
        decoded = verifyAuthToken(token);
      } catch {
        return res.status(401).json({
          message: "Invalid or expired token"
        });
      }

      const user = await User.findById(decoded.sub);

      if (!user) {
        return res.status(401).json({
          message: "Invalid token user"
        });
      }

      if ((decoded.tv ?? 0) !== (user.tokenVersion ?? 0)) {
        return res.status(401).json({
          message: "Session expired. Please login again"
        });
      }

      req.user = user;
      req.authMethod = "jwt";
      return next();
    }

    if (!req.session?.userId) {
      return res.status(401).json({
        message: "Please login first"
      });
    }

    const user = await User.findById(req.session.userId);

    if (!user) {
      return res.status(401).json({
        message: "Invalid session"
      });
    }

    req.user = user;
    req.authMethod = "session";
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = requireAuth;
