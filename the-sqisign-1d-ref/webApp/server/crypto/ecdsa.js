/**
 * ECDSA P-256 Crypto Provider
 * Uses Node.js built-in crypto for real keygen/sign/verify.
 */

import crypto from 'crypto';
import { performance } from 'perf_hooks';

export function keygen() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'P-256',
  });
  return {
    publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('hex'),
    secretKey: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('hex'),
  };
}

export function sign(secretKeyHex, message) {
  const privateKey = crypto.createPrivateKey({
    key: Buffer.from(secretKeyHex, 'hex'),
    format: 'der',
    type: 'pkcs8',
  });
  const sig = crypto.sign('sha256', Buffer.from(message, 'utf-8'), privateKey);
  return { signature: sig.toString('hex') };
}

export function verify(publicKeyHex, message, signatureHex) {
  const publicKey = crypto.createPublicKey({
    key: Buffer.from(publicKeyHex, 'hex'),
    format: 'der',
    type: 'spki',
  });
  const t0 = performance.now();
  const valid = crypto.verify(
    'sha256',
    Buffer.from(message, 'utf-8'),
    publicKey,
    Buffer.from(signatureHex, 'hex')
  );
  const t1 = performance.now();
  return {
    valid,
    measuredMs: t1 - t0,
    referenceCycles: 1_500_000,
    referenceMs: 0.5,
    note: 'Real ECDSA P-256 verification via Node.js crypto',
  };
}
