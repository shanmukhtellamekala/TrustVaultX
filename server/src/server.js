
require("dotenv").config();

const dns = require("node:dns");
const { isProduction, getCookieOptions } = require("./config/env");

// Fix MongoDB Atlas DNS resolution on local development
if (!isProduction) {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
}

const express = require("express");
const session = require("express-session");
const MongoStore = require("connect-mongo");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const connectDB = require("./config/database");
const authRoutes = require("./routes/auth");
const documentRoutes = require("./routes/documentRoutes");
const { getJwtSecret } = require("./utils/jwt");

const app = express();

const PORT = process.env.PORT || 5000;
const allowedOrigins = new Set([
  "https://trustvaultx-1.onrender.com",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
  ...(process.env.FRONTEND_URL || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean)
]);

const isLocalDevOrigin = (origin) =>
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

const isAllowedOrigin = (origin) => {
  if (!origin) return true;
  const normalizedOrigin = origin.trim().replace(/\/+$/, "");
  return (
    allowedOrigins.has(normalizedOrigin) ||
    (!isProduction && isLocalDevOrigin(normalizedOrigin))
  );
};

// =====================================
// 1. Validate environment variables
// =====================================

if (!process.env.MONGO_URI) {
  throw new Error("MONGO_URI is missing from .env");
}

if (
  !process.env.SESSION_SECRET ||
  process.env.SESSION_SECRET.length < 32
) {
  throw new Error("SESSION_SECRET must be at least 32 characters");
}

getJwtSecret();

// Trust proxy when deployed behind a reverse proxy
if (isProduction) {
  app.set("trust proxy", 1);
}

// =====================================
// 2. Security middleware
// =====================================

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
  })
);

app.use(
  cors({
    origin(origin, callback) {
      callback(null, isAllowedOrigin(origin));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["Content-Disposition"]
  })
);

// Limit JSON request size
app.use(express.json({ limit: "10kb" }));

// =====================================
// 3. Session configuration
// =====================================

app.use(
  session({
    name: "tv.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,

    store: MongoStore.default.create({
      mongoUrl: process.env.MONGO_URI,
      collectionName: "sessions",
      ttl: 60 * 60 * 8
    }),

    cookie: {
      ...getCookieOptions(),
      maxAge: 1000 * 60 * 60 * 8
    }
  })
);

// =====================================
// 4. Health check API
// =====================================

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "OK",
    message: "TrustVaultX backend is running"
  });
});

// =====================================
// 5. Rate limiting
// =====================================

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many authentication attempts. Please try again later."
  }
});

// =====================================
// 6. API routes
// =====================================

// Authentication routes
app.use("/api/auth", authLimiter, authRoutes);

// Document management routes
app.use("/api/documents", documentRoutes);

// =====================================
// 7. Handle unknown routes
// =====================================

app.use((req, res) => {
  res.status(404).json({
    message: "Route not found"
  });
});

// =====================================
// 8. Centralized error handling
// =====================================

app.use((err, req, res, next) => {
  console.error("Backend error:", err.message);

  // Multer upload errors
  if (err.name === "MulterError") {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        message: "File size exceeds the 10MB limit"
      });
    }

    if (err.code === "LIMIT_FILE_COUNT") {
      return res.status(400).json({
        message: "Only one file can be uploaded at a time"
      });
    }

    return res.status(400).json({
      message: "File upload failed"
    });
  }

  // File validation errors
  if (err.message === "File type not allowed") {
    return res.status(400).json({
      message: "File type not allowed"
    });
  }

  // Invalid JSON request
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      message: "Invalid JSON request"
    });
  }

  // Default server error
  if (res.headersSent) {
    return next(err);
  }

  res.status(500).json({
    message: "Internal server error"
  });
});

// =====================================
// 9. Start backend server
// =====================================

async function startServer() {
  await connectDB();

  app.listen(PORT, () => {
    console.log("--------------------------------");
    console.log("TrustVaultX Backend Started");
    console.log(`Server: http://localhost:${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
    console.log("MongoDB: Connected");
    console.log("--------------------------------");
  });
}

startServer().catch((error) => {
  console.error("Server startup failed:", error.message);
  process.exit(1);
});
