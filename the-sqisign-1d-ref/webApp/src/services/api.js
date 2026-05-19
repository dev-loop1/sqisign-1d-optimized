/**
 * QuantumGuard — Backend API Client (Part 3)
 */

const API_BASE = '/api';

async function apiCall(method, endpoint, body = null) {
  try {
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(`${API_BASE}${endpoint}`, opts);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Server error' }));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.warn(`[API] ${endpoint} failed:`, err.message);
    return null;
  }
}

export const keygen = (schemeId) =>
  apiCall('POST', '/keygen', { scheme: schemeId });

export const sign = (schemeId, secretKey, message) =>
  apiCall('POST', '/sign', { scheme: schemeId, secretKey, message });

export const verify = (schemeId, publicKey, message, signature) =>
  apiCall('POST', '/verify', { scheme: schemeId, publicKey, message, signature });

export const getSqisignComparison = () =>
  apiCall('GET', '/sqisign/comparison');

export const getSchemes = () =>
  apiCall('GET', '/schemes');

/** Run N iterations of verify and return stats */
export const runBench = (schemeId, message, iterations) =>
  apiCall('POST', '/bench', { scheme: schemeId, message, iterations });

/** Fetch full metrics export JSON */
export const getExport = () =>
  apiCall('GET', '/export');

/** Full keygen → sign → verify flow */
export async function fullAuthFlow(schemeId, message) {
  const keygenResult = await keygen(schemeId);
  if (!keygenResult) return null;
  const signResult = await sign(schemeId, keygenResult.secretKey, message);
  if (!signResult) return null;
  const verifyResult = await verify(
    schemeId, signResult.publicKey || keygenResult.publicKey, message, signResult.signature
  );
  return { keygenResult, signResult, verifyResult };
}
