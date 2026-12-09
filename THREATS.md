# TrustVaultX – Threat Model and Security Testing

## 1. Project Overview

TrustVaultX is a secure password management and document-sharing application. It uses authentication, encryption, access permissions, and audit logging to protect user data.

## 2. Identified Security Threats

| Threat | Impact | Security Measure |
|---|---|---|
| Brute-force attacks | Unauthorized login | Rate limiting |
| Unauthorized vault access | Password exposure | Vault password verification |
| Plaintext password exposure | Data leakage | AES-GCM encryption |
| Unauthorized downloads | Document leakage | Permission-based access |
| Unauthorized deletion | Data loss | Owner-only authorization |
| Unauthorized sharing | Unintended access | Owner-only sharing |
| Audit log modification | Loss of audit integrity | HMAC hash chain |

## 3. Security Testing

### Test 1: Login Rate Limiting
- Tested repeated incorrect login attempts.
- Verified rate limiting.
- Verified login after the rate-limit window.
- Result: PASS.

### Test 2: Vault Encryption
- Verified encrypted password storage.
- Tested vault lock and unlock.
- Tested incorrect password rejection.
- Verified persistence and account isolation.
- Result: PASS.

### Test 3: View-Only Document Permission
- Tested document download using a view-only recipient account.
- Received HTTP 403 Forbidden.
- Result: PASS.

### Test 4: Owner-Only Controls
- Tested unauthorized document deletion.
- Tested unauthorized document sharing.
- Tested unauthorized share revocation.
- Received HTTP 404 responses.
- Result: PASS.

### Test 5: Audit Log Integrity
- Generated HMAC-protected audit records.
- Verified five audit records.
- Checked sequence numbers, hash links, and HMAC values.
- Simulated record modification in memory.
- Successfully detected the simulated modification.
- Result: PASS.

## 4. Security Limitations and Future Improvements

- Implement HTTPS in production.
- Use a shared rate-limit store for multiple backend instances.
- Add malware scanning for uploaded documents.
- Store audit-chain checkpoints externally.
- Strengthen protection against XSS.
- Implement secure backup and recovery.

## 5. Conclusion

TrustVaultX implements authentication, encrypted password storage, document access control, and HMAC-based audit logging.

The documented tests demonstrate the security controls tested during development. Further independent security testing is recommended before production deployment.