import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

const ALGORITHM = "aes-256-gcm";

// Get encryption key - either from env (base64) or generate a default 32-byte key
function getEncryptionKey(): Buffer {
  const envKey = process.env.ENCRYPTION_KEY;
  if (envKey) {
    try {
      // Try to decode as base64 first
      const decoded = Buffer.from(envKey, "base64");
      if (decoded.length === 32) {
        return decoded;
      }
    } catch {
      // If base64 decode fails, fall through to string handling
    }

    // If it's a string, ensure it's exactly 32 bytes
    const keyBuffer = Buffer.from(envKey, "utf8");
    if (keyBuffer.length === 32) {
      return keyBuffer;
    } else if (keyBuffer.length > 32) {
      return keyBuffer.slice(0, 32);
    } else {
      // Pad with zeros if too short
      const paddedKey = Buffer.alloc(32);
      keyBuffer.copy(paddedKey);
      return paddedKey;
    }
  }

  // Default fallback - create a consistent 32-byte key
  return Buffer.from("default-key-32-chars-long-!!!!!!", "utf8");
}

const ENCRYPTION_KEY = getEncryptionKey();

export function encryptApiKey(plaintext: string): Uint8Array {
  const iv = randomBytes(16);
  const cipher = createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv);

  let encrypted = cipher.update(plaintext, "utf8");
  encrypted = Buffer.concat([encrypted, cipher.final()]);

  const authTag = cipher.getAuthTag();

  // Combine iv, authTag, and encrypted data
  const combined = Buffer.concat([iv, authTag, encrypted]);
  return new Uint8Array(combined);
}

export function decryptApiKey(ciphertext: Uint8Array): string {
  const buffer = Buffer.from(ciphertext);

  const iv = buffer.subarray(0, 16);
  const authTag = buffer.subarray(16, 32);
  const encrypted = buffer.subarray(32);

  const decipher = createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encrypted);
  decrypted = Buffer.concat([decrypted, decipher.final()]);

  return decrypted.toString("utf8");
}
