
const crypto = require("crypto");
const AuditLog = require("../models/AuditLog");

const GENESIS_HASH = "TRUSTVAULTX_AUDIT_GENESIS";
const INTEGRITY_VERSION = 2;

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
  writeQueue = writeQueue.then(async () => {
    try {
      const secret = process.env.AUDIT_LOG_SECRET;

      if (!secret) {
        throw new Error("AUDIT_LOG_SECRET is missing");
      }

      // Get the latest sequence across ALL audit log versions.
      const latestRecord = await AuditLog.findOne()
        .sort({ sequence: -1 })
        .select("sequence")
        .lean();

      const sequence = latestRecord
        ? latestRecord.sequence + 1
        : 1;

      // Get the latest version 2 record for hash chaining.
      const latestLog = await AuditLog.findOne({
        integrityVersion: INTEGRITY_VERSION
      })
        .sort({ sequence: -1 })
        .lean();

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
        integrityVersion: INTEGRITY_VERSION
      };

      const hash = createHash(logData, secret);

      await AuditLog.create({
        user,
        action,
        resourceType,
        resourceId,
        outcome,
        createdAt,
        integrityVersion: INTEGRITY_VERSION,
        sequence,
        previousHash,
        hash
      });

      console.log(`Version 2 audit log saved. Sequence: ${sequence}`);

    } catch (error) {
      console.error("Audit log could not be saved:", error.message);
    }
  });

  await writeQueue;
};

module.exports = auditLog;
