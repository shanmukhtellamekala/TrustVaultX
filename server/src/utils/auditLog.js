
const crypto = require("crypto");
const AuditLog = require("../models/AuditLog");

const GENESIS_HASH = "TRUSTVAULTX_AUDIT_GENESIS";

let writeQueue = Promise.resolve();

const createHash = (data, secret) => {
  return crypto
    .createHmac("sha256", secret)
    .update(JSON.stringify(data))
    .digest("hex");
};

const auditLog = async ({
  user = null,
  action,
  resourceType = null,
  resourceId = null,
  outcome
}) => {
  // Serialize writes within this Node.js process.
  writeQueue = writeQueue.then(async () => {
    try {
      const secret = process.env.AUDIT_LOG_SECRET;

      if (!secret) {
        throw new Error("AUDIT_LOG_SECRET is missing from .env");
      }

      const latestLog = await AuditLog.findOne({
        integrityVersion: 1
      })
        .sort({ sequence: -1 })
        .lean();

      const sequence = latestLog ? latestLog.sequence + 1 : 1;

      const previousHash = latestLog
        ? latestLog.hash
        : GENESIS_HASH;

      const createdAt = new Date();

      const logData = {
        sequence,
        user: user ? String(user) : null,
        action,
        resourceType,
        resourceId: resourceId ? String(resourceId) : null,
        outcome,
        createdAt: createdAt.toISOString(),
        previousHash,
        integrityVersion: 1
      };

      const hash = createHash(logData, secret);

      await AuditLog.create({
        user,
        action,
        resourceType,
        resourceId,
        outcome,
        createdAt,
        integrityVersion: 1,
        sequence,
        previousHash,
        hash
      });

    } catch (error) {
      // Audit failures must not interrupt the main application.
      console.error("Audit log could not be saved:", error.message);
    }
  });

  await writeQueue;
};

module.exports = auditLog;
