
const crypto = require("crypto");
const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({
  path: path.resolve(__dirname, "../../.env")
});

const AuditLog = require("../models/AuditLog");

const GENESIS_HASH = "TRUSTVAULTX_AUDIT_GENESIS";
const INTEGRITY_VERSION = 2;

const createHash = (data, secret) => {
  return crypto
    .createHmac("sha256", secret)
    .update(JSON.stringify(data))
    .digest("hex");
};

const verifyAuditLogs = async () => {
  try {
    const secret = process.env.AUDIT_LOG_SECRET;

    if (!secret || secret === "replace_with_a_random_secret") {
      throw new Error("A valid AUDIT_LOG_SECRET is required");
    }

    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is missing from server/.env");
    }

    await mongoose.connect(process.env.MONGO_URI);

    console.log("Connected to MongoDB.");

    const legacyCount = await AuditLog.countDocuments({
      integrityVersion: 1
    });

    console.log(`Legacy version 1 records: ${legacyCount}`);
    console.log("Legacy records are preserved but cannot be verified with the new secret.");

    const records = await AuditLog.find({
      integrityVersion: INTEGRITY_VERSION
    })
      .sort({ sequence: 1 })
      .lean();

    if (records.length === 0) {
      console.log("\nNo version 2 audit records found.");
      console.log("Perform an application action to create a new audit record.");
      return;
    }

    console.log(`\nVerifying ${records.length} version 2 records...\n`);

    let previousHash = GENESIS_HASH;
    let previousSequence = null;
    let allValid = true;

    for (const record of records) {
      const expectedSequence =
        previousSequence === null
          ? record.sequence
          : previousSequence + 1;

      const logData = {
        sequence: record.sequence,
        user: record.user ? String(record.user) : null,
        action: record.action,
        resourceType: record.resourceType,
        resourceId: record.resourceId
          ? String(record.resourceId)
          : null,
        outcome: record.outcome,
        createdAt: record.createdAt.toISOString(),
        previousHash: record.previousHash,
        integrityVersion: INTEGRITY_VERSION
      };

      const calculatedHash = createHash(logData, secret);

      let recordValid = true;

      if (record.sequence !== expectedSequence) {
        console.log(`Record ${record.sequence}: FAILED - Sequence gap`);
        recordValid = false;
      }

      if (record.previousHash !== previousHash) {
        console.log(`Record ${record.sequence}: FAILED - Previous hash mismatch`);
        recordValid = false;
      }

      if (record.hash !== calculatedHash) {
        console.log(`Record ${record.sequence}: FAILED - HMAC verification failed`);
        recordValid = false;
      }

      if (recordValid) {
        console.log(`Record ${record.sequence}: VALID`);
      } else {
        allValid = false;
      }

      previousHash = record.hash;
      previousSequence = record.sequence;
    }

    console.log("\n------------------------------");

    if (allValid) {
      console.log("VERSION 2 AUDIT LOG VERIFICATION PASSED");
      console.log("All version 2 records passed integrity checks.");
    } else {
      console.log("VERSION 2 AUDIT LOG VERIFICATION FAILED");
      console.log("Please inspect the failed records.");
    }

  } catch (error) {
    console.error("Verification error:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

verifyAuditLogs();
