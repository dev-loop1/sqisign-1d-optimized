/**
 * QuantumGuard — Full-Featured Express Backend (Part 3)
 */

import express from 'express';
import cors from 'cors';
import { performance } from 'perf_hooks';
import * as sqisign from './crypto/sqisign.js';
import * as ed25519 from './crypto/ed25519.js';
import * as ecdsa from './crypto/ecdsa.js';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// ── Scheme Registry ────────────────────────────────────────────────
const SCHEMES = {
  'sqisign-opt':  { name: 'SQISign-1D (Optimized)',  type: 'sqisign',   variant: 'optimized', referenceCycles: 6_247_709 },
  'ed25519':      { name: 'Ed25519',                   type: 'ed25519',   referenceCycles: 100_000 },
  'ecdsa-p256':   { name: 'ECDSA (P-256)',             type: 'ecdsa',     referenceCycles: 1_500_000 },
  'ml-dsa-65':    { name: 'ML-DSA-65 (Dilithium)',     type: 'simulated', referenceCycles: 600_000 },
  'sphincs-128s': { name: 'SPHINCS+-128s',             type: 'simulated', referenceCycles: 2_000_000 },
};

// ── Validate ──────────────────────────────────────────────────────
function getScheme(id) {
  const s = SCHEMES[id];
  if (!s) throw new Error(`Unknown scheme: ${id}`);
  return s;
}

// ── GET /api/schemes ───────────────────────────────────────────────
app.get('/api/schemes', (_req, res) => {
  const comp = sqisign.getBenchmarkComparison();
  
  // Dynamically update the reference cycles from the live benchmark
  SCHEMES['sqisign-opt'].referenceCycles = comp.optimized.verifyCycles;

  const list = Object.entries(SCHEMES).map(([id, meta]) => ({
    id, ...meta,
    hasRealBackend: ['sqisign', 'ed25519', 'ecdsa'].includes(meta.type),
  }));
  res.json({ schemes: list, sqisignBenchmark: comp });
});

// ── POST /api/keygen ───────────────────────────────────────────────
app.post('/api/keygen', (req, res) => {
  const { scheme: schemeId } = req.body;
  try {
    const meta = getScheme(schemeId);
    const t0 = performance.now();
    let result;
    if (meta.type === 'sqisign') result = sqisign.keygen();
    else if (meta.type === 'ed25519') result = ed25519.keygen();
    else if (meta.type === 'ecdsa') result = ecdsa.keygen();
    else result = { publicKey: '(simulated)', secretKey: '(simulated)', note: `${meta.name} — simulated keygen` };
    const elapsed = performance.now() - t0;
    res.json({ ...result, schemeId, keygenMs: elapsed, backend: meta.type });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// ── POST /api/sign ─────────────────────────────────────────────────
app.post('/api/sign', (req, res) => {
  const { scheme: schemeId, secretKey, message } = req.body;
  if (!message) return res.status(400).json({ error: 'message is required' });
  try {
    const meta = getScheme(schemeId);
    let result;
    if (meta.type === 'sqisign') result = sqisign.sign(message);
    else if (meta.type === 'ed25519') result = ed25519.sign(secretKey, message);
    else if (meta.type === 'ecdsa') result = ecdsa.sign(secretKey, message);
    else result = { signature: '(simulated)' };
    res.json({ ...result, schemeId, backend: meta.type });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// ── POST /api/verify ───────────────────────────────────────────────
app.post('/api/verify', (req, res) => {
  const { scheme: schemeId, publicKey, message, signature } = req.body;
  try {
    const meta = getScheme(schemeId);
    let result;
    if (meta.type === 'sqisign') {
      result = sqisign.verify(publicKey, message, signature, meta.variant);
    } else if (meta.type === 'ed25519') {
      result = ed25519.verify(publicKey, message, signature);
    } else if (meta.type === 'ecdsa') {
      result = ecdsa.verify(publicKey, message, signature);
    } else {
      // Simulated with realistic reference data
      const simMs = { 'ml-dsa-65': 0.2, 'sphincs-128s': 0.667 };
      result = {
        valid: true,
        referenceCycles: meta.referenceCycles,
        referenceMs: simMs[schemeId] ?? 0.5,
        note: `${meta.name} — simulated verification (reference benchmark data)`,
      };
    }
    res.json({ ...result, schemeId, backend: meta.type });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// ── POST /api/bench — Multi-iteration benchmarking ─────────────────
app.post('/api/bench', async (req, res) => {
  const { scheme: schemeId, message = 'QuantumGuard benchmark payload', iterations = 10 } = req.body;
  const N = Math.min(parseInt(iterations) || 5, 50); // cap at 50

  try {
    const meta = getScheme(schemeId);
    const times = [];

    // Keygen once
    let publicKey, secretKey;
    if (meta.type === 'ed25519') {
      const kg = ed25519.keygen();
      publicKey = kg.publicKey; secretKey = kg.secretKey;
    } else if (meta.type === 'ecdsa') {
      const kg = ecdsa.keygen();
      publicKey = kg.publicKey; secretKey = kg.secretKey;
    }

    for (let i = 0; i < N; i++) {
      let sig, verifyResult;

      if (meta.type === 'ed25519') {
        sig = ed25519.sign(secretKey, message).signature;
        verifyResult = ed25519.verify(publicKey, message, sig);
      } else if (meta.type === 'ecdsa') {
        sig = ecdsa.sign(secretKey, message).signature;
        verifyResult = ecdsa.verify(publicKey, message, sig);
      } else if (meta.type === 'sqisign') {
        verifyResult = sqisign.verify(undefined, undefined, undefined, meta.variant);
        times.push(verifyResult.measuredMs);
        continue;
      } else {
        times.push(0);
        continue;
      }

      times.push(verifyResult.measuredMs);
    }

    const sorted = [...times].sort((a, b) => a - b);
    const mean = times.reduce((a, b) => a + b, 0) / times.length;
    const median = sorted[Math.floor(sorted.length / 2)];
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    const stddev = Math.sqrt(times.reduce((s, v) => s + (v - mean) ** 2, 0) / times.length);

    res.json({
      schemeId, iterations: N, backend: meta.type,
      stats: { mean, median, min, max, stddev },
      times,
    });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// ── GET /api/export — Full metrics JSON ────────────────────────────
app.get('/api/export', (_req, res) => {
  const CPU_HZ = 3e9;
  const metrics = Object.entries(SCHEMES).map(([id, meta]) => ({
    id,
    name: meta.name,
    referenceCycles: meta.referenceCycles,
    referenceMs: (meta.referenceCycles / CPU_HZ) * 1000,
    backend: meta.type,
  }));
  const comparison = sqisign.getBenchmarkComparison();
  res.json({
    exportedAt: new Date().toISOString(),
    platform: 'x86_64, 3 GHz reference',
    schemes: metrics,
    sqisignComparison: comparison,
    sqisignOptimizations: comparison.optimized.optimizations,
  });
});

// ── GET /api/sqisign/comparison ────────────────────────────────────
app.get('/api/sqisign/comparison', (_req, res) => {
  res.json(sqisign.getBenchmarkComparison());
});

// ── Start ──────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n  ✦ QuantumGuard API  →  http://localhost:${PORT}`);
  console.log(`  SQISign KAT: ${sqisign.getBenchmarkComparison().katVectorCount} vectors | Ed25519: native | ECDSA P-256: native | ML-DSA/SPHINCS+: simulated\n`);
});
