/**
 * QuantumGuard — Scheme Roster
 * Single source of truth for all signature scheme benchmark data.
 * Values sourced from our BTP project's SQISign-1D optimization work
 * and NIST PQC standardization benchmarks.
 */

export const SCHEMES = [
  {
    id: 'sqisign-opt',
    name: 'SQISign-1D (Optimized)',
    shortName: 'SQISign Opt',
    category: 'PQC — Isogeny',
    accent: '#22d3ee',
    accentRgb: '34, 211, 238',
    verifyCycles: 6_247_709,
    pkSize: 64,
    sigSize: 177,
    nistLevel: 1,
    quantumSafe: true,
    standardization: 1,   // Research candidate
    simplicity: 2,        // Complex isogeny math
    animationType: 'isogeny',
    animationDuration: 3000,
    description: 'Our optimized SQISign-1D verification path with fused Fp2 assembly, batched Montgomery inversion, and shortened 128-bit Montgomery ladder. Median: 6.25M cycles (smart compressed, 50 runs).',
    strengths: ['Smallest combined PK+Sig size of any PQC scheme', 'Quantum-resistant at NIST Level 1', 'Verification optimized with hand-tuned x86-64 assembly'],
    weaknesses: ['Slow signing time', 'Complex mathematical foundations', 'Not yet NIST standardized'],
    bestFor: ['IoT Firmware Verification', 'Long-Term Certificates', 'Bandwidth-Constrained Links'],
  },
  {
    id: 'ml-dsa-65',
    name: 'ML-DSA-65 (Dilithium)',
    shortName: 'ML-DSA-65',
    category: 'PQC — Lattice',
    accent: '#34d399',
    accentRgb: '52, 211, 153',
    verifyCycles: 600_000,
    pkSize: 1952,
    sigSize: 3309,
    nistLevel: 3,
    quantumSafe: true,
    standardization: 5,   // NIST Finalized
    simplicity: 6,
    animationType: 'lattice',
    animationDuration: 1500,
    description: 'NIST-standardized lattice-based signature scheme (FIPS 204). Extremely fast verification but large key and signature sizes.',
    strengths: ['NIST standardized (FIPS 204)', 'Very fast verification', 'Well-understood security'],
    weaknesses: ['Large public key (1,952 B)', 'Large signature (3,309 B)', 'High bandwidth cost'],
    bestFor: ['TLS/HTTPS', 'General-Purpose Authentication', 'Cloud Infrastructure'],
  },
  {
    id: 'sphincs-128s',
    name: 'SPHINCS+-128s',
    shortName: 'SPHINCS+',
    category: 'PQC — Hash-Based',
    accent: '#fb923c',
    accentRgb: '251, 146, 60',
    verifyCycles: 2_000_000,
    pkSize: 32,
    sigSize: 7856,
    nistLevel: 1,
    quantumSafe: true,
    standardization: 5,   // NIST Finalized
    simplicity: 7,
    animationType: 'merkle',
    animationDuration: 2200,
    description: 'NIST-standardized hash-based signature scheme (FIPS 205). Conservative security assumptions — relies only on hash function security.',
    strengths: ['Minimal security assumptions (hash only)', 'NIST standardized (FIPS 205)', 'Tiny public key (32 B)'],
    weaknesses: ['Enormous signature (7,856 B)', 'Slower verification than lattice', 'Very slow signing'],
    bestFor: ['Firmware Signing', 'Code Signing', 'Long-Term Archival'],
  },
  {
    id: 'ecdsa-p256',
    name: 'ECDSA (P-256)',
    shortName: 'ECDSA',
    category: 'Classical — ECC',
    accent: '#60a5fa',
    accentRgb: '96, 165, 250',
    verifyCycles: 1_500_000,
    pkSize: 64,
    sigSize: 64,
    nistLevel: 0,
    quantumSafe: false,
    standardization: 5,   // NIST standard (FIPS 186-5)
    simplicity: 7,
    animationType: 'ecc',
    animationDuration: 1800,
    description: 'The workhorse of today\'s internet — used in TLS, Bitcoin, and virtually every PKI system. Broken by Shor\'s algorithm on a quantum computer.',
    strengths: ['Universally deployed', 'Very compact (128 B total)', 'NIST standardized'],
    weaknesses: ['Broken by quantum computers', 'Requires constant-time implementation care', 'No post-quantum security'],
    bestFor: ['Current TLS/HTTPS', 'Blockchain', 'Legacy Systems'],
  },
  {
    id: 'ed25519',
    name: 'Ed25519',
    shortName: 'Ed25519',
    category: 'Classical — ECC',
    accent: '#f87171',
    accentRgb: '248, 113, 113',
    verifyCycles: 100_000,
    pkSize: 32,
    sigSize: 64,
    nistLevel: 0,
    quantumSafe: false,
    standardization: 5,   // RFC 8032
    simplicity: 8,
    animationType: 'classical',
    animationDuration: 1200,
    description: 'The fastest classical signature scheme — used in SSH, Signal, and Tor. Designed for speed and simplicity. Completely broken by quantum computers.',
    strengths: ['Extremely fast verification (~100K cycles)', 'Tiny footprint (96 B total)', 'Simple, constant-time by design'],
    weaknesses: ['Completely broken by quantum computers', 'No post-quantum security whatsoever', 'Will become obsolete'],
    bestFor: ['SSH Authentication', 'Real-Time Systems', 'Speed-Critical Applications'],
  },
];

/** Get a scheme by its ID */
export const getScheme = (id) => SCHEMES.find(s => s.id === id);

/** Get the accent color for a scheme */
export const getAccent = (id) => getScheme(id)?.accent ?? '#22d3ee';
