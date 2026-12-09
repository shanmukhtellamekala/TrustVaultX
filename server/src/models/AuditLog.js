
const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true
    },

    action: {
      type: String,
      required: true,
      enum: [
        "LOGIN_SUCCESS",
        "LOGIN_FAILURE",
        "LOGOUT",
        "VAULT_VERIFY_SUCCESS",
        "VAULT_VERIFY_FAILURE",
        "DOCUMENT_UPLOAD",
        "DOCUMENT_VIEW",
        "DOCUMENT_DOWNLOAD",
        "DOCUMENT_SHARE",
        "DOCUMENT_SHARE_REVOKE",
        "DOCUMENT_DELETE",
        "ACCESS_DENIED"
      ]
    },

    resourceType: {
      type: String,
      enum: ["auth", "vault", "document"],
      default: null
    },

    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    },

    outcome: {
      type: String,
      enum: ["SUCCESS", "FAILURE", "DENIED"],
      required: true
    },

    // Audit integrity fields
    integrityVersion: {
      type: Number
    },

    sequence: {
      type: Number,
      unique: true,
      sparse: true
    },

    previousHash: {
      type: String
    },

    hash: {
      type: String
    }
  },
  {
    timestamps: { createdAt: true, updatedAt: false }
  }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("AuditLog", auditLogSchema);
