
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const ITERATIONS = 600000;

// Convert bytes to Base64
const toBase64 = (bytes) => {
  let binary = "";

  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });

  return btoa(binary);
};

// Convert Base64 to bytes
const fromBase64 = (value) => {
  return Uint8Array.from(atob(value), (char) =>
    char.charCodeAt(0)
  );
};

// Derive a non-extractable AES-256 key
const deriveKey = async (masterPassword, salt) => {
  if (!window.crypto?.subtle) {
    throw new Error("Secure encryption is not available. Use HTTPS or localhost.");
  }

  const passwordKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(masterPassword),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: ITERATIONS,
      hash: "SHA-256"
    },
    passwordKey,
    {
      name: "AES-GCM",
      length: 256
    },
    false,
    ["encrypt", "decrypt"]
  );
};

// Create a new vault key
export const createVaultKey = async (masterPassword) => {
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const key = await deriveKey(masterPassword, salt);

  return {
    key,
    salt: toBase64(salt)
  };
};

// Unlock an existing vault
export const unlockVaultKey = async (
  masterPassword,
  savedSalt
) => {
  const salt = fromBase64(savedSalt);

  return deriveKey(masterPassword, salt);
};

// Encrypt password records
export const encryptPasswords = async (passwords, key, salt) => {
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const encryptedData = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv
    },
    key,
    encoder.encode(JSON.stringify(passwords))
  );

  return {
    version: 1,
    salt,
    iv: toBase64(iv),
    data: toBase64(new Uint8Array(encryptedData))
  };
};

// Decrypt password records
export const decryptPasswords = async (encryptedRecord, key) => {
  if (encryptedRecord.version !== 1) {
    throw new Error("Unsupported encrypted vault format");
  }

  const iv = fromBase64(encryptedRecord.iv);
  const data = fromBase64(encryptedRecord.data);

  const decryptedData = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv
    },
    key,
    data
  );

  return JSON.parse(decoder.decode(decryptedData));
};
