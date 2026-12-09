# TrustVaultX – Secure Password Manager and Document Sharing Platform

## 1. Project Overview

TrustVaultX is a web-based security application designed to securely manage passwords and share documents with controlled access permissions.

The application provides encrypted password storage, user authentication, secure document uploads, permission-based sharing, and audit logging to improve data security and privacy.

## 2. Key Features

- **User Authentication:** Secure registration and login using password hashing.
- **Password Vault:** Store and manage passwords securely.
- **Vault Encryption:** Uses AES-256-GCM encryption with PBKDF2 key derivation.
- **Secure Document Upload:** Upload supported documents with file validation.
- **Document Sharing:** Share documents with other registered users.
- **Access Control:** Supports view and download permissions.
- **Permission Revocation:** Document owners can revoke sharing access.
- **Audit Logging:** Records important security-related activities.
- **Audit Integrity:** Uses HMAC-based hash chaining to detect unauthorized modifications to chained audit records.
- **Rate Limiting:** Helps protect authentication and vault verification endpoints against repeated attempts.

## 3. Technologies Used

### Frontend
- React.js
- Vite
- JavaScript
- HTML
- CSS
- Web Crypto API

### Backend
- Node.js
- Express.js
- MongoDB
- Mongoose
- bcryptjs
- Express Session

### Security Technologies
- AES-256-GCM
- PBKDF2 with SHA-256
- HMAC-SHA-256
- Password Hashing
- Rate Limiting
- Role and Permission-Based Access Control

## 4. Project Structure

```text
trustvaultx/
│
├── client/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── README.md
│
├── server/
│   ├── src/
│   ├── .env
│   └── package.json
│
├── README.md
├── THREATS.md
└── PROMPTS.md
```

## 5. Installation and Setup

### Prerequisites

- Node.js and npm
- MongoDB
- Visual Studio Code
- Web browser

### Step 1: Clone or Download the Project

Open the project folder in Visual Studio Code.

### Step 2: Install Backend Dependencies

Open a terminal and navigate to the server folder:

```bash
cd server
npm install
```

### Step 3: Configure Environment Variables

Create or update the `.env` file inside the server folder.

Add the required configuration values using your project's existing variable names:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/trustvaultx
SESSION_SECRET=your_secure_session_secret
AUDIT_LOG_SECRET=your_secure_audit_log_secret
```

Use strong, randomly generated secrets. Never upload the `.env` file or expose secret values publicly.

### Step 4: Start the Backend

From the server folder, run:

```bash
npm start
```

The backend runs on port 5000.

### Step 5: Install Frontend Dependencies

Open another terminal:

```bash
cd client
npm install
```

### Step 6: Start the Frontend

```bash
npm run dev
```

Open the local URL displayed by Vite, normally:

```text
http://localhost:5173
```

## 6. Security Implementation

### Password Security
- User passwords are hashed using bcrypt.
- Authentication endpoints use rate limiting.
- Sessions are used to manage authenticated users.

### Vault Encryption
- Password vault data is encrypted using AES-256-GCM.
- PBKDF2 with SHA-256 is used for key derivation.
- Random salt and initialization vector values are generated.
- The derived vault key is maintained in application memory while unlocked.

### Document Security
- Uploaded files are validated by type and size.
- Files are stored using generated filenames in a private upload directory.
- Document access is checked against ownership and sharing permissions.
- Unauthorized access and downloads are denied.
- Owners can revoke document-sharing permissions.

### Audit Log Integrity
- Security events are recorded in audit logs.
- HMAC-SHA-256 is used to protect the integrity of chained records.
- Each chained record contains a sequence number and previous-record hash.
- A verification script checks the chain and detects simulated record tampering.

## 7. Security Testing

The following security checks were performed during development:

1. Login rate-limiting test.
2. Vault encryption, unlocking, and incorrect-password test.
3. View-only permission test, including rejection of unauthorized downloads.
4. Owner-only document management and sharing tests.
5. Audit log sequence, hash-chain, and simulated tampering verification.

Refer to **THREATS.md** for the documented threats, mitigations, and test results.

## 8. Limitations and Future Enhancements

- Add HTTPS for production deployment.
- Use a shared rate-limiting store for multi-instance deployments.
- Integrate malware scanning for uploaded documents.
- Add external audit checkpoints to strengthen audit-log verification.
- Improve protection against cross-site scripting (XSS).
- Implement automated security testing and monitoring.
- Add secure backup and recovery mechanisms.

## 9. AI Assistance

AI assistance was used during project planning, implementation guidance, debugging, security testing guidance, and documentation.

Generated suggestions and code were reviewed and tested during development. Refer to **PROMPTS.md** for AI prompt documentation.

## 10. Conclusion

TrustVaultX provides a secure approach to password management and controlled document sharing. By combining encryption, authentication, access control, rate limiting, and audit-log integrity verification, the project demonstrates important practical application security concepts.
