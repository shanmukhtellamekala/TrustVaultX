const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const mongoose = require("mongoose");

const Document = require("../models/Document");
const DocumentShare = require("../models/DocumentShare");
const User = require("../models/User");
const requireAuth = require("../middleware/requireAuth");
const auditLog = require("../utils/auditLog");

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, "../private_uploads");

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const allowedTypes = {
  ".pdf": "application/pdf",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".txt": "text/plain",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg"
};

// Return only safe document information to the frontend.
const safeDocument = (document) => ({
  _id: document._id,
  originalName: document.originalName,
  mimeType: document.mimeType,
  size: document.size,
  createdAt: document.createdAt,
  updatedAt: document.updatedAt
});

// Validate MongoDB IDs.
const validId = (id) => mongoose.Types.ObjectId.isValid(id);

// Validate stored filenames and prevent path traversal.
const getFilePath = (document) => {
  const storedName = document.storedName;

  if (
    typeof storedName !== "string" ||
    path.basename(storedName) !== storedName ||
    !/^[a-f0-9-]{36}\.(pdf|docx|txt|png|jpg|jpeg)$/i.test(storedName)
  ) {
    throw new Error("Invalid stored document filename");
  }

  return path.join(UPLOAD_DIR, storedName);
};

// Validate actual file signatures.
const validateFileSignature = async (file) => {
  const handle = await fs.promises.open(file.path, "r");

  try {
    const buffer = Buffer.alloc(8);
    const { bytesRead } = await handle.read(buffer, 0, 8, 0);
    const header = buffer.subarray(0, bytesRead);

    const extension = path.extname(file.originalname).toLowerCase();

    if (extension === ".pdf") {
      return header.toString("ascii").startsWith("%PDF-");
    }

    if (extension === ".png") {
      return header.equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      );
    }

    if (extension === ".jpg" || extension === ".jpeg") {
      return (
        header.length >= 3 &&
        header[0] === 0xff &&
        header[1] === 0xd8 &&
        header[2] === 0xff
      );
    }

    if (extension === ".docx") {
      return (
        header.length >= 4 &&
        header[0] === 0x50 &&
        header[1] === 0x4b &&
        [0x03, 0x05, 0x07].includes(header[2]) &&
        [0x04, 0x06, 0x08].includes(header[3])
      );
    }

    if (extension === ".txt") {
      const content = await fs.promises.readFile(file.path);
      return !content.includes(0);
    }

    return false;
  } finally {
    await handle.close();
  }
};

// Configure private file storage.
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },

  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    cb(null, crypto.randomUUID() + extension);
  }
});

const upload = multer({
  storage,

  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1
  },

  fileFilter: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const expectedMime = allowedTypes[extension];

    if (!expectedMime || file.mimetype !== expectedMime) {
      return cb(new Error("File type not allowed"));
    }

    cb(null, true);
  }
});

// Helper to check document ownership.
const findOwnedDocument = (id, userId) =>
  Document.findOne({
    _id: id,
    owner: userId
  });

// Helper to check whether a document file exists.
const checkFileExists = (filePath) => fs.existsSync(filePath);

// --------------------------------------------------
// 1. UPLOAD DOCUMENT
// --------------------------------------------------

router.post(
  "/upload",
  requireAuth,
  upload.single("document"),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          message: "Please select a document"
        });
      }

      const validSignature = await validateFileSignature(req.file);

      if (!validSignature) {
        await fs.promises.unlink(req.file.path).catch(() => {});

        return res.status(400).json({
          message: "File content does not match its file type"
        });
      }

      const document = await Document.create({
        owner: req.user._id,
        originalName: path.basename(req.file.originalname),
        storedName: req.file.filename,
        mimeType: req.file.mimetype,
        size: req.file.size
      });

      await auditLog({
        user: req.user._id,
        action: "DOCUMENT_UPLOAD",
        resourceType: "document",
        resourceId: document._id,
        outcome: "SUCCESS"
      });

      res.status(201).json({
        message: "Document uploaded successfully",
        document: safeDocument(document)
      });
    } catch (error) {
      if (req.file) {
        await fs.promises.unlink(req.file.path).catch(() => {});
      }

      next(error);
    }
  }
);

// --------------------------------------------------
// 2. GET MY DOCUMENTS
// --------------------------------------------------

router.get("/my", requireAuth, async (req, res, next) => {
  try {
    const documents = await Document.find({
      owner: req.user._id
    }).sort({ createdAt: -1 });

    res.json({
      count: documents.length,
      documents: documents.map(safeDocument)
    });
  } catch (error) {
    next(error);
  }
});

// --------------------------------------------------
// 3. GET DOCUMENTS SHARED WITH ME
// --------------------------------------------------

router.get("/shared-with-me", requireAuth, async (req, res, next) => {
  try {
    const shares = await DocumentShare.find({
      recipient: req.user._id
    })
      .populate({
        path: "document",
        select: "originalName mimeType size createdAt updatedAt owner"
      })
      .populate("owner", "name email")
      .sort({ createdAt: -1 });

    const validShares = shares
      .filter((share) => share.document !== null)
      .map((share) => ({
        _id: share._id,
        permission: share.permission,
        createdAt: share.createdAt,
        document: safeDocument(share.document),
        owner: share.owner
      }));

    res.json({
      count: validShares.length,
      shares: validShares
    });
  } catch (error) {
    next(error);
  }
});

// --------------------------------------------------
// 4. SHARE DOCUMENT
// --------------------------------------------------

router.post("/:id/share", requireAuth, async (req, res, next) => {
  try {
    const { email, permission = "view" } = req.body;

    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid document ID"
      });
    }

    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      return res.status(400).json({
        message: "Enter a valid recipient email"
      });
    }

    if (!["view", "download"].includes(permission)) {
      return res.status(400).json({
        message: "Permission must be view or download"
      });
    }

    const document = await findOwnedDocument(
      req.params.id,
      req.user._id
    );

    if (!document) {
      return res.status(404).json({
        message: "Document not found or you are not the owner"
      });
    }

    const recipient = await User.findOne({
      email: email.trim().toLowerCase()
    });

    if (!recipient) {
      return res.status(404).json({
        message: "No registered user found with this email"
      });
    }

    if (recipient._id.toString() === req.user._id.toString()) {
      return res.status(400).json({
        message: "You cannot share a document with yourself"
      });
    }

    const share = await DocumentShare.findOneAndUpdate(
      {
        document: document._id,
        recipient: recipient._id
      },
      {
        owner: req.user._id,
        permission
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    ).populate("recipient", "name email");

    await auditLog({
      user: req.user._id,
      action: "DOCUMENT_SHARE",
      resourceType: "document",
      resourceId: document._id,
      outcome: "SUCCESS"
    });

    res.status(201).json({
      message: "Document shared successfully",
      share
    });
  } catch (error) {
    next(error);
  }
});

// --------------------------------------------------
// 5. GET USERS WITH ACCESS TO MY DOCUMENT
// --------------------------------------------------

router.get("/:id/shares", requireAuth, async (req, res, next) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid document ID"
      });
    }

    const document = await findOwnedDocument(
      req.params.id,
      req.user._id
    );

    if (!document) {
      return res.status(404).json({
        message: "Document not found or you are not the owner"
      });
    }

    const shares = await DocumentShare.find({
      document: document._id,
      owner: req.user._id
    })
      .populate("recipient", "name email")
      .sort({ createdAt: -1 });

    res.json({
      count: shares.length,
      shares
    });
  } catch (error) {
    next(error);
  }
});

// --------------------------------------------------
// 6. VIEW DOCUMENT
// --------------------------------------------------

router.get("/:id/view", requireAuth, async (req, res, next) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid document ID"
      });
    }

    const document = await Document.findById(req.params.id);

    if (!document) {
      return res.status(404).json({
        message: "Document not found"
      });
    }

    const isOwner =
      document.owner.toString() === req.user._id.toString();

    if (!isOwner) {
      const share = await DocumentShare.findOne({
        document: document._id,
        recipient: req.user._id,
        permission: "view"
      });

      if (!share) {
        await auditLog({
          user: req.user._id,
          action: "ACCESS_DENIED",
          resourceType: "document",
          resourceId: document._id,
          outcome: "DENIED"
        });

        return res.status(403).json({
          message: "You do not have permission to view this document"
        });
      }
    }

    const filePath = getFilePath(document);

    if (!checkFileExists(filePath)) {
      return res.status(404).json({
        message: "Document file not found"
      });
    }

    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", document.mimeType);
    res.setHeader(
      "Content-Disposition",
      `inline; filename="document"; filename*=UTF-8''${encodeURIComponent(
        document.originalName
      )}`
    );

    await auditLog({
      user: req.user._id,
      action: "DOCUMENT_VIEW",
      resourceType: "document",
      resourceId: document._id,
      outcome: "SUCCESS"
    });

    res.sendFile(filePath);
  } catch (error) {
    next(error);
  }
});

// --------------------------------------------------
// 7. DOWNLOAD DOCUMENT
// --------------------------------------------------

router.get("/:id/download", requireAuth, async (req, res, next) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid document ID"
      });
    }

    const document = await Document.findById(req.params.id);

    if (!document) {
      return res.status(404).json({
        message: "Document not found"
      });
    }

    const isOwner =
      document.owner.toString() === req.user._id.toString();

    if (!isOwner) {
      const share = await DocumentShare.findOne({
        document: document._id,
        recipient: req.user._id,
        permission: "download"
      });

      if (!share) {
        await auditLog({
          user: req.user._id,
          action: "ACCESS_DENIED",
          resourceType: "document",
          resourceId: document._id,
          outcome: "DENIED"
        });

        return res.status(403).json({
          message: "You do not have permission to download this document"
        });
      }
    }

    const filePath = getFilePath(document);

    if (!checkFileExists(filePath)) {
      return res.status(404).json({
        message: "Document file not found"
      });
    }

    res.setHeader("Cache-Control", "private, no-store");

    await auditLog({
      user: req.user._id,
      action: "DOCUMENT_DOWNLOAD",
      resourceType: "document",
      resourceId: document._id,
      outcome: "SUCCESS"
    });

    res.download(filePath, document.originalName);
  } catch (error) {
    next(error);
  }
});

// --------------------------------------------------
// 8. REVOKE DOCUMENT ACCESS
// --------------------------------------------------

router.delete(
  "/:id/share/:shareId",
  requireAuth,
  async (req, res, next) => {
    try {
      if (
        !validId(req.params.id) ||
        !validId(req.params.shareId)
      ) {
        return res.status(400).json({
          message: "Invalid document or share ID"
        });
      }

      const document = await findOwnedDocument(
        req.params.id,
        req.user._id
      );

      if (!document) {
        return res.status(404).json({
          message: "Document not found or you are not the owner"
        });
      }

      const share = await DocumentShare.findOneAndDelete({
        _id: req.params.shareId,
        document: document._id,
        owner: req.user._id
      });

      if (!share) {
        return res.status(404).json({
          message: "Share not found"
        });
      }

      await auditLog({
        user: req.user._id,
        action: "DOCUMENT_SHARE_REVOKE",
        resourceType: "document",
        resourceId: document._id,
        outcome: "SUCCESS"
      });

      res.json({
        message: "Document access revoked successfully"
      });
    } catch (error) {
      next(error);
    }
  }
);

// --------------------------------------------------
// 9. DELETE DOCUMENT
// --------------------------------------------------

router.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid document ID"
      });
    }

    const document = await findOwnedDocument(
      req.params.id,
      req.user._id
    );

    if (!document) {
      return res.status(404).json({
        message: "Document not found"
      });
    }

    const filePath = getFilePath(document);

    await DocumentShare.deleteMany({
      document: document._id
    });

    await Document.deleteOne({
      _id: document._id,
      owner: req.user._id
    });

    await fs.promises.unlink(filePath).catch((error) => {
      if (error.code !== "ENOENT") {
        console.error("File cleanup error:", error.message);
      }
    });

    await auditLog({
      user: req.user._id,
      action: "DOCUMENT_DELETE",
      resourceType: "document",
      resourceId: document._id,
      outcome: "SUCCESS"
    });

    res.json({
      message: "Document deleted successfully"
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;