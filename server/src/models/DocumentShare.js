
const mongoose = require("mongoose");

const documentShareSchema = new mongoose.Schema(
  {
    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      required: true
    },

    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    permission: {
      type: String,
      enum: ["view", "download"],
      default: "view",
      required: true
    }
  },
  {
    timestamps: true
  }
);

// Prevent duplicate active shares for the same recipient.
documentShareSchema.index(
  { document: 1, recipient: 1 },
  { unique: true }
);

module.exports = mongoose.model(
  "DocumentShare",
  documentShareSchema
);
