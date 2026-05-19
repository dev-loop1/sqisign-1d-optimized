/**
 * QuantumGuard — Metric Calculation Utilities
 */

const CPU_FREQ_HZ = 3_000_000_000; // 3 GHz reference machine

/** Convert CPU cycles to milliseconds at 3 GHz */
export const cyclesToMs = (cycles) => (cycles / CPU_FREQ_HZ) * 1000;

/** Format milliseconds to display string */
export const formatMs = (ms) => {
  if (ms < 0.001) return `${(ms * 1000).toFixed(2)} µs`;
  if (ms < 1) return `${ms.toFixed(4)} ms`;
  if (ms < 1000) return `${ms.toFixed(2)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
};

/** Format cycle count with commas */
export const formatCycles = (cycles) =>
  cycles.toLocaleString('en-US');

/** Format bytes to human-readable */
export const formatBytes = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
};

/** Combined PK + Signature footprint in bytes */
export const combinedFootprint = (scheme) =>
  scheme.pkSize + scheme.sigSize;

/** Network transfer time in ms, given link speed in kbps */
export const networkXferMs = (scheme, kbps) =>
  ((combinedFootprint(scheme) * 8) / (kbps * 1000)) * 1000;

/** Total authentication time = verify latency + network transfer */
export const totalAuthMs = (scheme, kbps) =>
  cyclesToMs(scheme.verifyCycles) + networkXferMs(scheme, kbps);

/** Network speed presets */
export const NETWORK_PRESETS = [
  { label: 'LoRaWAN',   kbps: 50,       description: '50 kbps — IoT sensor networks' },
  { label: 'Satellite',  kbps: 64,       description: '64 kbps — LEO satellite uplink' },
  { label: '3G Mobile',  kbps: 1_000,    description: '1 Mbps — legacy cellular' },
  { label: 'Fiber',      kbps: 1_000_000, description: '1 Gbps — datacenter fiber' },
];

/** Normalize a value to 0–10 scale for radar chart */
export const normalize = (value, min, max, invert = false) => {
  const clamped = Math.max(min, Math.min(max, value));
  const norm = (clamped - min) / (max - min);
  return invert ? (1 - norm) * 10 : norm * 10;
};

/** Generate radar scores for a scheme (all axes normalized 0–10) */
export const radarScores = (scheme) => ({
  verifySpeed:      normalize(scheme.verifyCycles, 50_000, 30_000_000, true),
  keyCompactness:   normalize(scheme.pkSize, 32, 2000, true),
  sigCompactness:   normalize(scheme.sigSize, 64, 8000, true),
  quantumResist:    scheme.quantumSafe ? (scheme.nistLevel >= 3 ? 10 : 7) : 0,
  standardization:  scheme.standardization * 2,
  simplicity:       scheme.simplicity,
});
