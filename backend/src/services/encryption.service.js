import crypto from 'node:crypto';
import env from '../config/env.js';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;

/**
 * Derives a consistent 32-byte key from ENCRYPTION_SECRET using SHA-256.
 * Works safely regardless of whether ENCRYPTION_SECRET is hex or passphrase text.
 * @returns {Buffer}
 */
function getEncryptionKey() {
  return crypto.createHash('sha256').update(env.ENCRYPTION_SECRET, 'utf8').digest();
}

/**
 * Encrypts a sensitive API key with AES-256-GCM.
 * Never returns or logs the plaintext secret.
 * @param {string} plainText
 * @returns {{ encryptedKey: string, iv: string, authTag: string, keyLast4: string }}
 */
export function encryptSecret(plainText) {
  if (!plainText || typeof plainText !== 'string') {
    throw new Error('Cannot encrypt empty secret');
  }

  const trimmed = plainText.trim();
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([cipher.update(trimmed, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    encryptedKey: encrypted.toString('hex'),
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    keyLast4: trimmed.slice(-4),
  };
}

/**
 * Decrypts an AES-256-GCM encrypted API credential.
 * @param {{ encryptedKey: string, iv: string, authTag: string }} payload
 * @returns {string}
 */
export function decryptSecret({ encryptedKey, iv, authTag }) {
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(iv, 'hex')
  );
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedKey, 'hex')),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
}

/**
 * Produces a UI-safe masked representation showing only the last 4 characters.
 * @param {string} keyLast4
 * @returns {string}
 */
export function maskKeyLast4(keyLast4) {
  if (!keyLast4) return '••••••••';
  return `••••••••${keyLast4}`;
}
