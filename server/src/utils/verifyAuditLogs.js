
require("dotenv").config({
  path: require("path").resolve(__dirname, "../../.env")
});

const mongoose = require("mongoose");
const crypto = require("crypto");
const AuditLog = require("../models/AuditLog");

const GENESIS_HASH = "TRUSTVAULTX_AUDIT_GENESIS";

function calculateHash(data, secret) {
  return crypto
    .createHmac("sha256", secret)
    .update(JSON.stringify(data))
    .digest("hex");
}

async function verifyAuditLogs() {
  try {
    const secret = process.env.AUDIT_LOG_SECRET;

    if (!secret) {
      throw new Error("AUDIT_LOG_SECRET is missing from .env");
    }

    await mongoose.connect(process.env.MONGO_URI);

    const records = await AuditLog.find({
      integrityVersion: 1
    })
      .sort({ sequence: 1 })
      .lean();

    if (records.length === 0) {
      console.log("No integrity-protected audit records found.");
      return;
    }

    let previousHash = GENESIS_HASH;
    let allValid = true;
    let tamperingDetected = false;

    console.log(`Checking ${records.length} audit records...\n`);

    for (let i = 0; i < records.length; i++) {
      const record = records[i];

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
        integrityVersion: record.integrityVersion
      };

      const calculatedHash = calculateHash(logData, secret);

      // Check sequence, chain link and original HMAC
      const sequenceValid = record.sequence === i + 1;
      const linkValid = record.previousHash === previousHash;

      const hashValid =
        /^[a-f0-9]{64}$/i.test(record.hash || "") &&
        calculatedHash === record.hash;

      // Simulate changing data in memory only
      if (i === 0) {
        const tamperedData = {
          ...logData,
          outcome:
            logData.outcome === "SUCCESS"
              ? "FAILURE"
              : "SUCCESS"
        };

        const tamperedHash = calculateHash(tamperedData, secret);

        if (tamperedHash !== record.hash) {
          tamperingDetected = true;
          console.log("Tampering simulation: DETECTED");
          console.log("Modified data does not match the stored HMAC.\n");
        } else {
          console.log("Tampering simulation: NOT DETECTED");
          allValid = false;
        }
      }

      if (!sequenceValid || !linkValid || !hashValid) {
        allValid = false;

        console.log(`Record ${record.sequence}: FAILED`);

        if (!sequenceValid) {
          console.log(" - Sequence number mismatch");
        }

        if (!linkValid) {
          console.log(" - Previous hash mismatch");
        }

        if (!hashValid) {
          console.log(" - HMAC verification failed");
        }
      } else {
        console.log(`Record ${record.sequence}: VALID`);
      }

      previousHash = record.hash;
    }

    console.log("\n----------------------------");

    if (allValid && tamperingDetected) {
      console.log("AUDIT LOG VERIFICATION PASSED");
      console.log("All original records are valid.");
      console.log("Simulated tampering was successfully detected.");
    } else {
      console.log("AUDIT LOG VERIFICATION FAILED");
      console.log("Please check the integrity verification results.");
    }

  } catch (error) {
    console.error("Verification error:", error.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

verifyAuditLogs();
