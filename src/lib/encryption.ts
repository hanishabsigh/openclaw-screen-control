/**
 * Encryption utilities for secure screen data transmission
 * Uses libsodium via tweetnacl for authenticated encryption
 */

import nacl from 'tweetnacl';

export interface EncryptionKeyPair {
  publicKey: Uint8Array;
  secretKey: Uint8Array;
}

export interface EncryptedMessage {
  ciphertext: string;
  nonce: string;
}

/**
 * Generate a new encryption key pair
 */
export function generateKeyPair(): EncryptionKeyPair {
  const keyPair = nacl.box.keyPair();
  return {
    publicKey: keyPair.publicKey,
    secretKey: keyPair.secretKey,
  };
}

/**
 * Generate a random nonce for encryption
 */
export function generateNonce(): Uint8Array {
  return nacl.randomBytes(nacl.box.nonceLength);
}

/**
 * Encrypt data for a recipient using their public key
 */
export function encryptForRecipient(
  message: Uint8Array,
  recipientPublicKey: Uint8Array,
  senderSecretKey: Uint8Array,
  nonce: Uint8Array = generateNonce()
): EncryptedMessage {
  const ciphertext = nacl.box(message, nonce, recipientPublicKey, senderSecretKey);

  if (!ciphertext) {
    throw new Error('Encryption failed');
  }

  return {
    ciphertext: bytesToBase64(ciphertext),
    nonce: bytesToBase64(nonce),
  };
}

/**
 * Decrypt message from sender using their public key
 */
export function decryptFromSender(
  encrypted: EncryptedMessage,
  senderPublicKey: Uint8Array,
  recipientSecretKey: Uint8Array
): Uint8Array {
  const ciphertext = base64ToBytes(encrypted.ciphertext);
  const nonce = base64ToBytes(encrypted.nonce);

  const plaintext = nacl.box.open(
    ciphertext,
    nonce,
    senderPublicKey,
    recipientSecretKey
  );

  if (!plaintext) {
    throw new Error('Decryption failed - authentication check failed');
  }

  return plaintext;
}

/**
 * Encrypt data using a shared secret key (symmetric, faster)
 * Ideal for bulk data like screen frames
 */
export function encryptSymmetric(
  message: Uint8Array,
  sharedKey: Uint8Array,
  nonce: Uint8Array = nacl.randomBytes(nacl.secretbox.nonceLength)
): { ciphertext: Uint8Array; nonce: Uint8Array } {
  if (sharedKey.length !== 32) {
    throw new Error('Shared key must be exactly 32 bytes');
  }

  const ciphertext = nacl.secretbox(message, nonce, sharedKey);

  if (!ciphertext) {
    throw new Error('Symmetric encryption failed');
  }

  return { ciphertext, nonce };
}

/**
 * Decrypt data using shared secret key
 */
export function decryptSymmetric(
  ciphertext: Uint8Array,
  nonce: Uint8Array,
  sharedKey: Uint8Array
): Uint8Array {
  if (sharedKey.length !== 32) {
    throw new Error('Shared key must be exactly 32 bytes');
  }

  const plaintext = nacl.secretbox.open(ciphertext, nonce, sharedKey);

  if (!plaintext) {
    throw new Error('Symmetric decryption failed - authentication check failed');
  }

  return plaintext;
}

/**
 * Convert string to Uint8Array
 */
export function stringToBytes(str: string): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(str);
}

/**
 * Convert Uint8Array to string
 */
export function bytesToString(bytes: Uint8Array): string {
  const decoder = new TextDecoder();
  return decoder.decode(bytes);
}

/**
 * Convert Uint8Array to base64
 */
export function bytesToBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64');
}

/**
 * Convert base64 to Uint8Array
 */
export function base64ToBytes(base64: string): Uint8Array {
  return new Uint8Array(Buffer.from(base64, 'base64'));
}
