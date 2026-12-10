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
TrustVaultX/
│
├── client/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── README.md
│
├── server/
│   ├── src/
│   ├── private_uploads/
│   ├── package.json
│   └── .env.example
│
├── .gitignore
├── README.md
├── THREATS.md
└── PROMPTS.md
```

**Note:** The actual `server/.env` file contains private configuration and must not be uploaded to GitHub. Create it locally using the example configuration.

## 5. Installation and Setup

### Prerequisites

- Node.js and npm
- MongoDB
- Visual Studio Code
- Web browser

### Step 1: Clone the Repository

```bash
git clone https://github.com/shanmukhtellamekala/TrustVaultX.git
cd TrustVaultX
```

### Step 2: Install Backend Dependencies

```bash
cd server
npm install
```

### Step 3: Configure Environment Variables

Create a `.env` file inside the `server` folder.

Add the required configuration values using the variable names expected by your backend:

```env
MONGO_URI=mongodb://127.0.0.1:27017/trustvaultx
SESSION_SECRET=your_secure_session_secret
AUDIT_LOG_SECRET=your_secure_audit_log_secret
FRONTEND_URL=https://trustvaultx-1.onrender.com,http://localhost:5173
```

Use strong, randomly generated secrets. Never upload the actual `.env` file or expose secret values publicly.

The frontend uses `http://localhost:5000/api` in local development and the deployed backend URL in production by default. Set `VITE_API_URL` to override the complete API base URL (including `/api`).

For the Render frontend static site, add a rewrite rule with source `/*` and destination `/index.html` so direct visits and page refreshes on client routes such as `/login` work. Keep both the deployed frontend origin and any local development origins in the backend's comma-separated `FRONTEND_URL`.

Set `NODE_ENV=production` on the Render backend so session cookies are sent securely over HTTPS.

### Step 4: Start the Backend

From the server folder, run:

```bash
npm start
```

The backend runs on port 5000.

### Step 5: Install Frontend Dependencies

Open another terminal at the project root and run:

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
- The current write queue serializes audit-log writes within a single Node.js process.

## 7. Security Testing

The following manual security checks were performed during development:

1. Login rate-limiting test.
2. Vault encryption, unlocking, and incorrect-password test.
3. View-only permission test, including rejection of unauthorized downloads.
4. Owner-only document management and sharing tests.
5. Audit log sequence, hash-chain, and simulated tampering verification.

Refer to **THREATS.md** for the documented threats, mitigations, and test results.

## 8. Limitations and Future Enhancements

- Add HTTPS for production deployment.
- Use a shared rate-limiting store for multi-instance deployments.
- Introduce distributed sequencing or locking for audit-log writes across multiple server instances.
- Add external audit checkpoints to help detect deletion of the latest audit records.
- Integrate malware scanning for uploaded documents.
- Improve protection against cross-site scripting (XSS).
- Implement automated security testing and monitoring.
- Add secure backup and recovery mechanisms.

## 9. AI Assistance

AI assistance was used during project planning, implementation guidance, debugging, security testing guidance, and documentation.

Relevant suggestions and generated code were reviewed, adapted, and tested during development. **PROMPTS.md** documents the AI-assisted development activities.

## 10. Conclusion

TrustVaultX provides a secure approach to password management and controlled document sharing. By combining encryption, authentication, access control, rate limiting, and audit-log integrity verification, the project demonstrates important practical application security concepts.