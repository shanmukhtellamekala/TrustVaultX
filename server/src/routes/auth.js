
const express = require("express");
const bcrypt = require("bcryptjs");
const rateLimit = require("express-rate-limit");

const User = require("../models/User");
const requireAuth = require("../middleware/requireAuth");
const auditLog = require("../utils/auditLog");
const { getCookieOptions } = require("../config/env");
const { signAuthToken } = require("../utils/jwt");

const router = express.Router();

// 1. RATE LIMITER FOR NORMAL LOGIN
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    message: "Too many login attempts. Please try again after 15 minutes."
  }
});

// 2. RATE LIMITER FOR VAULT PASSWORD VERIFICATION
const verifyPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    message: "Too many password verification attempts. Please try again after 15 minutes."
  }
});

// 3. USER REGISTRATION
router.post("/register", async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        message: "Invalid registration details"
      });
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || cleanName.length > 80) {
      return res.status(400).json({
        message: "Enter a valid name"
      });
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
      cleanEmail.length > 254
    ) {
      return res.status(400).json({
        message: "Enter a valid email"
      });
    }

    const passwordBytes = Buffer.byteLength(password, "utf8");

    if (passwordBytes < 12 || passwordBytes > 72) {
      return res.status(400).json({
        message: "Password must be 12–72 bytes long"
      });
    }

    const existingUser = await User.findOne({
      email: cleanEmail
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      password: hashedPassword
    });

    return res.status(201).json({
      message: "Registration successful",
      user: {
        id: user._id,
        name: user.name,
        email: user.email
      }
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    next(error);
  }
});

// 4. USER LOGIN WITH RATE LIMITING
router.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        message: "Enter valid login details"
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase()
    }).select("+password");

    if (
      !user ||
      !(await bcrypt.compare(password, user.password))
    ) {
      await auditLog({
        action: "LOGIN_FAILURE",
        resourceType: "auth",
        outcome: "FAILURE"
      });

      return res.status(401).json({
        message: "Invalid email or password"
      });
    }

    req.session.regenerate((error) => {
      if (error) return next(error);

      req.session.userId = user._id.toString();

      req.session.save(async (saveError) => {
        if (saveError) return next(saveError);

        await auditLog({
          user: user._id,
          action: "LOGIN_SUCCESS",
          resourceType: "auth",
          outcome: "SUCCESS"
        });

        const token = signAuthToken(user);

        return res.json({
          message: "Login successful",
          token,
          user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role
          }
        });
      });
    });

  } catch (error) {
    next(error);
  }
});

// 5. VERIFY LOGIN PASSWORD FOR VAULT UNLOCK
router.post(
  "/verify-password",
  requireAuth,
  verifyPasswordLimiter,
  async (req, res, next) => {
    try {
      const { password } = req.body;

      if (typeof password !== "string" || !password) {
        return res.status(400).json({
          message: "Password is required"
        });
      }

      const user = await User.findById(req.user._id)
        .select("+password");

      if (!user) {
        return res.status(401).json({
          message: "User not found"
        });
      }

      const isValid = await bcrypt.compare(
        password,
        user.password
      );

      if (!isValid) {
        await auditLog({
          user: user._id,
          action: "VAULT_VERIFY_FAILURE",
          resourceType: "vault",
          outcome: "FAILURE"
        });

        return res.status(401).json({
          message: "Incorrect password"
        });
      }

      await auditLog({
        user: user._id,
        action: "VAULT_VERIFY_SUCCESS",
        resourceType: "vault",
        outcome: "SUCCESS"
      });

      return res.json({
        message: "Password verified successfully",
        verified: true
      });

    } catch (error) {
      next(error);
    }
  }
);

// 6. GET CURRENT USER
router.get("/me", requireAuth, (req, res) => {
  res.json({
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role
    }
  });
});

// 7. USER LOGOUT
router.post("/logout", requireAuth, async (req, res, next) => {
  const userId = req.user._id;

  try {
    await User.findByIdAndUpdate(userId, {
      $inc: { tokenVersion: 1 }
    });
  } catch (error) {
    return next(error);
  }

  const finishLogout = async () => {
    res.clearCookie("tv.sid", getCookieOptions());

    await auditLog({
      user: userId,
      action: "LOGOUT",
      resourceType: "auth",
      outcome: "SUCCESS"
    });

    return res.json({
      message: "Logout successful"
    });
  };

  if (!req.session) {
    return finishLogout();
  }

  req.session.destroy(async (error) => {
    if (error) return next(error);
    return finishLogout();
  });
});

module.exports = router;
