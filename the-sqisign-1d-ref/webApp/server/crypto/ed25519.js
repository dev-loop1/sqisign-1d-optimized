/**
 * Ed25519 Crypto Provider
 * Uses Node.js built-in crypto module for real keygen/sign/verify.
 */

import crypto from 'crypto';
import { performance } from 'perf_hooks';

/** Generate an Ed25519 keypair */
export function keygen() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  return {
    publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('hex'),
    secretKey: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('hex'),
  };
}

/** Sign a message with Ed25519 */
export function sign(secretKeyHex, message) {
  const privateKey = crypto.createPrivateKey({
    key: Buffer.from(secretKeyHex, 'hex'),
    format: 'der',
    type: 'pkcs8',
  });
  const sig = crypto.sign(null, Buffer.from(message, 'utf-8'), privateKey);
  return {
    signature: sig.toString('hex'),
  };
}

/** Verify an Ed25519 signature with timing */
export function verify(publicKeyHex, message, signatureHex) {
  const publicKey = crypto.createPublicKey({
    key: Buffer.from(publicKeyHex, 'hex'),
    format: 'der',
    type: 'spki',
  });

  const t0 = performance.now();
  const valid = crypto.verify(
    null,
    Buffer.from(message, 'utf-8'),
    publicKey,
    Buffer.from(signatureHex, 'hex')
  );
  const t1 = performance.now();

  return {
    valid,
    measuredMs: t1 - t0,
    referenceCycles: 100_000,
    referenceMs: 0.033,
    note: 'Real Ed25519 verification via Node.js crypto',
  };
}
